/** Keep a programmatically restored textarea caret inside its scroll viewport. */
export function revealTextareaCaret(input: HTMLTextAreaElement) {
  if (!input.isConnected || document.activeElement !== input) return;
  const style = getComputedStyle(input);
  const mirror = document.createElement("div");
  for (const property of [
    "font",
    "line-height",
    "letter-spacing",
    "word-spacing",
    "text-indent",
    "text-align",
    "text-transform",
    "tab-size",
    "padding-top",
    "padding-right",
    "padding-bottom",
    "padding-left",
    "overflow-wrap",
    "word-break",
  ])
    mirror.style.setProperty(property, style.getPropertyValue(property));
  Object.assign(mirror.style, {
    position: "fixed",
    top: "0",
    left: "-100000px",
    visibility: "hidden",
    pointerEvents: "none",
    boxSizing: "border-box",
    width: `${input.clientWidth}px`,
    whiteSpace: input.wrap === "off" ? "pre" : "pre-wrap",
    border: "0",
    margin: "0",
  });
  const caret =
    input.selectionDirection === "backward"
      ? input.selectionStart
      : input.selectionEnd;
  const marker = document.createElement("span");
  marker.textContent = "\u200b";
  mirror.append(input.value.slice(0, caret), marker);
  document.body.appendChild(mirror);
  try {
    const box = marker.getBoundingClientRect(),
      origin = mirror.getBoundingClientRect();
    const lineHeight =
      parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.2;
    const top = box.top - origin.top,
      bottom = top + lineHeight;
    const paddingTop = parseFloat(style.paddingTop) || 0,
      paddingBottom = parseFloat(style.paddingBottom) || 0;
    if (bottom > input.scrollTop + input.clientHeight - paddingBottom)
      input.scrollTop = bottom - input.clientHeight + paddingBottom;
    else if (top < input.scrollTop + paddingTop)
      input.scrollTop = Math.max(0, top - paddingTop);
    if (input.wrap === "off") {
      const left = box.left - origin.left;
      if (left > input.scrollLeft + input.clientWidth - 4)
        input.scrollLeft = left - input.clientWidth + 4;
      else if (left < input.scrollLeft) input.scrollLeft = left;
    }
  } finally {
    mirror.remove();
  }
}
