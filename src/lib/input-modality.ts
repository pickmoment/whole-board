/** Keep pointer-driven focus quiet, including focus restored by dialogs. */
export function installInputModality(doc: Document = document) {
  const root = doc.documentElement;
  const previous = root.getAttribute("data-input-modality");
  const style = doc.createElement("style");
  style.textContent =
    ':root[data-input-modality="pointer"] :is(button,[role="button"],[role="switch"]):focus{outline:none!important}';
  doc.head.appendChild(style);
  const pointer = () => root.setAttribute("data-input-modality", "pointer");
  const keyboard = (event: KeyboardEvent) => {
    if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey)
      return;
    const target = event.target instanceof Element ? event.target : null;
    const navigating = event.key === "Tab";
    const activating =
      ["Enter", " "].includes(event.key) &&
      target?.closest('button,a[href],[role="button"],[role="switch"]');
    const navigatingWidget =
      [
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
        "Home",
        "End",
      ].includes(event.key) &&
      target?.closest(
        '[role="menu"],[role="menubar"],[role="tablist"],[role="listbox"],[role="radiogroup"],[role="tree"]',
      );
    // Board shortcuts don't move focus. Keep pointer-restored button focus
    // quiet until the user actually navigates or activates a control by key.
    if (!navigating && !activating && !navigatingWidget) return;
    root.setAttribute("data-input-modality", "keyboard");
  };
  pointer();
  doc.addEventListener("pointerdown", pointer, true);
  doc.addEventListener("keydown", keyboard, true);
  return () => {
    doc.removeEventListener("pointerdown", pointer, true);
    doc.removeEventListener("keydown", keyboard, true);
    style.remove();
    if (previous === null) root.removeAttribute("data-input-modality");
    else root.setAttribute("data-input-modality", previous);
  };
}
