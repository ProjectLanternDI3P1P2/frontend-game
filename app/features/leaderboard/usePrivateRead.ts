import { ref, shallowRef, watchEffect } from "vue";

// Re-run when the selected hero, view or family changes. Never keep a previous
// publication visible or commit a late response, even if the transport ignores abort.
export function usePrivateRead<T>(
  read: (signal: AbortSignal) => Promise<T> | undefined,
) {
  const data = shallowRef<T>();
  const failed = ref(false);
  const revision = ref(0);
  watchEffect(async (onCleanup) => {
    const current = revision.value;
    const controller = new AbortController();
    onCleanup(() => controller.abort());
    data.value = undefined;
    failed.value = false;
    try {
      const result = await read(controller.signal);
      if (!controller.signal.aborted && current === revision.value) data.value = result;
    } catch {
      if (!controller.signal.aborted) failed.value = true;
    }
  });
  return { data, failed, reload: () => revision.value++ };
}
