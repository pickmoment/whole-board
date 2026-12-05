import { currentTimeValue } from "./current-time";

/** Only expand the command immediately before the caret, never existing text elsewhere. */
export function dateShortcut(
  text: string,
  allowEnd: boolean,
  now = new Date(),
) {
  const match = /(?<![\\!])!(날짜|시간|현재)(\s*)$/.exec(text);
  if (!match || (!allowEnd && !match[2])) return null;
  return {
    start: match.index,
    value:
      currentTimeValue(
        match[1] === "날짜"
          ? "date"
          : match[1] === "시간"
            ? "time"
            : "datetime",
        now,
      ) + match[2],
  };
}

/** Capture before React's field handlers so all editors receive the expanded value. */
export function installTextDateShortcuts() {
  const composing = new WeakSet<Element>();
  let replacing = false;
  const field = (target: EventTarget | null) => {
    if (!(target instanceof HTMLElement)) return null;
    if (target instanceof HTMLTextAreaElement) return target;
    if (target instanceof HTMLInputElement)
      return ["text", "search", "tel", "url", "email"].includes(target.type)
        ? target
        : null;
    return target.closest<HTMLElement>('[contenteditable="true"]');
  };
  const expand = (
    target: EventTarget | null,
    allowEnd: boolean,
    notify = false,
  ) => {
    const el = field(target);
    if (!el || composing.has(el) || replacing) return;
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      if (
        el.readOnly ||
        el.disabled ||
        el.selectionStart === null ||
        el.selectionStart !== el.selectionEnd
      )
        return;
      const caret = el.selectionStart;
      const replacement = dateShortcut(el.value.slice(0, caret), allowEnd);
      if (!replacement) return;
      const value =
        el.value.slice(0, replacement.start) +
        replacement.value +
        el.value.slice(caret);
      // Bypass React's value tracker; its onChange must observe this as a real edit.
      const prototype =
        el instanceof HTMLInputElement
          ? HTMLInputElement.prototype
          : HTMLTextAreaElement.prototype;
      Object.getOwnPropertyDescriptor(prototype, "value")!.set!.call(el, value);
      const nextCaret = replacement.start + replacement.value.length;
      el.setSelectionRange(nextCaret, nextCaret);
    } else {
      const selection = window.getSelection();
      if (
        !selection?.isCollapsed ||
        !selection.rangeCount ||
        !el.contains(selection.anchorNode)
      )
        return;
      const before = selection.getRangeAt(0).cloneRange();
      before.selectNodeContents(el);
      before.setEnd(selection.anchorNode!, selection.anchorOffset);
      const text = before.cloneContents().textContent ?? "";
      const replacement = dateShortcut(text, allowEnd);
      if (!replacement) return;
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let offset = 0;
      let node: Node | null;
      while ((node = walker.nextNode())) {
        const length = node.textContent?.length ?? 0;
        if (offset + length > replacement.start) break;
        offset += length;
      }
      if (!node) return;
      const range = selection.getRangeAt(0).cloneRange();
      range.setStart(node, replacement.start - offset);
      // A command may span inline formatting, but must not join separate lines.
      if (
        range
          .cloneContents()
          .querySelector("br,p,div,li,pre,h1,h2,h3,h4,h5,h6,blockquote,td,th")
      )
        return;
      selection.removeAllRanges();
      selection.addRange(range);
      // insertText retains surrounding formatting and the browser's edit history.
      replacing = true;
      try {
        document.execCommand("insertText", false, replacement.value);
      } finally {
        replacing = false;
      }
    }
    if (notify) {
      replacing = true;
      try {
        el.dispatchEvent(
          new InputEvent("input", {
            bubbles: true,
            inputType: "insertReplacementText",
          }),
        );
      } finally {
        replacing = false;
      }
    }
  };
  const input = (event: Event) => {
    if (!(event as InputEvent).isComposing) expand(event.target, false);
  };
  const keydown = (event: KeyboardEvent) => {
    if (
      !event.isComposing &&
      event.keyCode !== 229 &&
      !event.altKey &&
      [" ", "Enter", "Tab"].includes(event.key)
    )
      expand(event.target, true, true);
  };
  const start = (event: CompositionEvent) => {
    const el = field(event.target);
    if (el) composing.add(el);
  };
  const end = (event: CompositionEvent) => {
    const el = field(event.target);
    if (el) composing.delete(el);
    expand(event.target, false, true);
  };
  const blur = (event: FocusEvent) => expand(event.target, true, true);
  document.addEventListener("input", input, true);
  document.addEventListener("keydown", keydown, true);
  document.addEventListener("compositionstart", start, true);
  document.addEventListener("compositionend", end, true);
  document.addEventListener("blur", blur, true);
  return () => {
    document.removeEventListener("input", input, true);
    document.removeEventListener("keydown", keydown, true);
    document.removeEventListener("compositionstart", start, true);
    document.removeEventListener("compositionend", end, true);
    document.removeEventListener("blur", blur, true);
  };
}
