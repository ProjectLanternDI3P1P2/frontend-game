import { PLAY_PATH } from "../lobbyClosure";

export function useCampNavigation() {
  const router = useRouter();

  function previousCamp() {
    const previous = router.options.history.state.back;
    if (typeof previous !== "string") return;
    const origin = router.resolve(previous);
    if (origin.name === router.resolve(PLAY_PATH).name) return origin;
  }

  function backToCamp() {
    if (previousCamp()) {
      router.back();
      return;
    }
    return router.replace(PLAY_PATH);
  }

  return { previousCamp, backToCamp };
}
