#!/usr/bin/env python3
"""
E2E parallel test runner for the game client (.github/workflows/ci.yml).

Two steps, so the backend stack boots while CI sets up the frontend:
    python3 scripts/e2e/e2e_parallel.py backends --spec "<lanes from spec_planner.py>"
    python3 scripts/e2e/e2e_parallel.py tests    --spec "<same lanes>"

Locally, `open` prepares the same stack, then opens the Cypress app to watch the specs run:
    python3 scripts/e2e/e2e_parallel.py backends
    python3 scripts/e2e/e2e_parallel.py open

`open` pauses 1 s after every Cypress action to follow it on screen; --slow-mo 0 turns it off.
Without --spec, every spec forms one lane.

One runner holds one stack: the compose services (gateway on 8088, Keycloak on 8081) and the
Nuxt build on 3000. Ports are fixed by the realm and the JWT issuer, so every lane shares them;
each lane N only gets its own Cypress instance.
"""

import argparse
import os
import shutil
import subprocess
import sys
import threading
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

from config import (  # pylint: disable=import-error,wrong-import-position
    BASE_CDP_PORT,
    ROOT,
    FRONT_PORT,
    GATEWAY_PORT,
    KEYCLOAK_PORT,
    log,
    worker_log_dir,
)
from servers import (  # pylint: disable=import-error,wrong-import-position
    enable_password_grant,
    localhost_url,
    pipe_output,
    start_backend,
    start_frontend,
    wait_for_backend,
    wait_for_servers,
)
from spec_planner import (  # pylint: disable=import-error,wrong-import-position
    get_spec_files,
    resolve_spec_lanes,
)

NODE = shutil.which("node") or "node"
CYPRESS_CLI = ROOT / "node_modules" / "cypress" / "bin" / "cypress"


def cypress_browser() -> str:
    """Use Cypress' bundled browser locally, and Chrome in the GitHub runner."""
    return os.environ.get("E2E_BROWSER") or (
        "chrome" if os.environ.get("GITHUB_ACTIONS") == "true" else "electron"
    )


def cypress_options(extra_config: str = "") -> list[str]:
    """Browser, base URL and the API URLs the specs read, shared by `run` and `open`."""
    return [
        "--browser",
        cypress_browser(),
        "--config",
        # app.baseURL is /game/: specs visit app routes ("/auth"), not "/game/auth".
        f"baseUrl={localhost_url(FRONT_PORT, '/game')}{extra_config}",
        "--env",
        f"gatewayUrl={localhost_url(GATEWAY_PORT)},keycloakUrl={localhost_url(KEYCLOAK_PORT)}",
    ]


def prepare_stack() -> subprocess.Popen:
    """Wait for the backends, open the password grant, start the frontend and return it."""
    wait_for_backend()
    enable_password_grant()
    front = start_frontend()
    wait_for_servers()
    return front


def open_cypress() -> int:
    """Open the Cypress app on the ready stack: pick a spec and watch it run."""
    log("All servers ready. Opening Cypress...")
    return subprocess.call(
        [NODE, str(CYPRESS_CLI), "open", "--e2e", *cypress_options()],
        cwd=str(ROOT),
    )


def run_cypress(worker: int, specs: list[Path]) -> int:
    """Run a Cypress instance for this worker on the given spec files."""
    screenshots_path = f"cypress/results/screenshots/screenshots-{worker}"

    log_dir = worker_log_dir(worker)
    log_dir.mkdir(parents=True, exist_ok=True)
    cypress_log = log_dir / "cypress.log"

    # xvfb-run exists on the Linux runners only; a local Windows or macOS run has a display.
    xvfb = ["xvfb-run", "-a"] if sys.platform == "linux" else []
    cmd = [
        *xvfb,
        NODE,
        str(CYPRESS_CLI),
        "run",
        "--spec",
        ",".join(s.relative_to(ROOT).as_posix() for s in specs),
        *cypress_options(f",screenshotsFolder={screenshots_path}"),
    ]
    log(f"Worker {worker}: launching Cypress ({len(specs)} spec(s))...")

    env = {**os.environ, "CYPRESS_REMOTE_DEBUGGING_PORT": str(BASE_CDP_PORT + worker)}
    proc = subprocess.Popen(
        cmd,
        cwd=str(ROOT),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
    )
    output_thread = threading.Thread(
        target=pipe_output,
        args=(proc.stdout, f"[W{worker}|cypress]"),
        kwargs={"log_file": cypress_log},
    )
    output_thread.start()
    proc.wait()
    output_thread.join(timeout=5)
    log(f"Worker {worker}: Cypress finished with exit code {proc.returncode}")

    if proc.returncode != 0:
        log(f"Worker {worker}: full logs → cypress/results/workers/worker-{worker}/")

    return proc.returncode


def run_tests(lanes: list[list[Path]]) -> int:
    """Run one Cypress per lane on the ready stack."""
    workers = len(lanes)
    start_time = time.time()
    log("All servers ready. Launching Cypress workers...")
    for i, lane in enumerate(lanes):
        log(f"Worker {i} lane: {[str(s.relative_to(ROOT)) for s in lane]}")
    results: list[int] = [0] * workers

    def cypress_worker(worker: int) -> None:
        results[worker] = run_cypress(worker, lanes[worker])

    threads = [threading.Thread(target=cypress_worker, args=(i,)) for i in range(workers)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()

    elapsed = time.time() - start_time
    minutes, seconds = divmod(int(elapsed), 60)
    duration_str = f"{minutes}m{seconds:02d}s" if minutes else f"{seconds}s"

    exit_code = max(results)
    log(
        f"Done in {duration_str}. {'All tests passed.' if exit_code == 0 else f'{sum(1 for r in results if r != 0)} worker(s) had failures.'}"
    )
    return exit_code


def main() -> None:
    parser = argparse.ArgumentParser(description="Run the game client E2E tests in parallel.")
    parser.add_argument("step", choices=("backends", "tests", "open"))
    parser.add_argument(
        "--spec",
        default="",
        metavar="LANES",
        help=(
            "One runner's lanes from spec_planner.py: specs comma-separated, lanes "
            "separated by '|'. Each lane gets its own Cypress worker. Default: every "
            "spec in one lane. Ignored by `open`."
        ),
    )
    parser.add_argument(
        "--slow-mo",
        type=int,
        metavar="MS",
        help="Pause after every Cypress action (default: 1000 for `open`, 0 for `tests`).",
    )
    args = parser.parse_args()

    if args.step == "backends":
        start_backend()
        return

    lanes = resolve_spec_lanes(args.spec) if args.spec else [get_spec_files()]
    slow_mo = args.slow_mo
    if slow_mo is None:
        slow_mo = 1000 if args.step == "open" else 0
    # Cypress reads CYPRESS_* variables into Cypress.env(); every Cypress below inherits it.
    os.environ["CYPRESS_slowMo"] = str(slow_mo)
    front = prepare_stack()
    try:
        if args.step == "open":
            sys.exit(open_cypress())
        log(f"tests: {len(lanes)} worker(s)")
        sys.exit(run_tests(lanes))
    finally:
        # A front left running keeps the port for the next run.
        front.terminate()


if __name__ == "__main__":
    main()
