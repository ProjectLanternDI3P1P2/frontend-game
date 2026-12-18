import { onBeforeUnmount, onMounted, type Ref } from "vue";

/**
 * Focuses the `UiModal` around `content` and keeps Tab inside it. The modal is teleported
 * out of the page, which the caller makes inert: without this, Tab would leave the dialog.
 */
export function useDialogFocus(content: Ref<HTMLElement | null>) {
  function onKeydown(event: KeyboardEvent) {
    if (event.key !== "Tab") return;
    const dialog = content.value?.closest("dialog");
    if (!dialog) return;
    const controls = dialog.querySelectorAll<HTMLElement>(
      "button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex='0']",
    );
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (!first || !last) return;
    const active = document.activeElement;
    if (
      !dialog.contains(active) ||
      active === dialog ||
      active === (event.shiftKey ? first : last)
    ) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  }

  onMounted(() => {
    content.value?.closest("dialog")?.focus();
    window.addEventListener("keydown", onKeydown);
  });
  onBeforeUnmount(() => window.removeEventListener("keydown", onKeydown));
}
