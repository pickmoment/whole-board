import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type Tip = { target: HTMLElement; label: string };

/** One tooltip layer also covers buttons in dialogs, menus and portals. */
export function InstantTooltips() {
  const id = useId();
  const [tip, setTip] = useState<Tip | null>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ x: 0, y: 0 });

  useEffect(() => {
    let hover: HTMLElement | null = null;
    let focus: HTMLElement | null = null;
    let current: HTMLElement | null = null;
    let dismissed = false;
    let addedLabel: string | null = null;
    const titles = new Map<HTMLElement, string | null>();
    const button = (target: EventTarget | null) =>
      target instanceof Element
        ? target.closest<HTMLElement>('button,[role="button"],[role="switch"]')
        : null;
    const hide = () => {
      if (current) {
        const description = (current.getAttribute("aria-describedby") || "")
          .split(/\s+/)
          .filter((value) => value && value !== id)
          .join(" ");
        if (description) current.setAttribute("aria-describedby", description);
        else current.removeAttribute("aria-describedby");
      }
      setTip(null);
    };
    const release = () => {
      observer.disconnect();
      for (const [element, title] of titles) {
        if (element.getAttribute("title") !== "") continue;
        if (title === null) element.removeAttribute("title");
        else element.setAttribute("title", title);
      }
      titles.clear();
      if (
        current &&
        addedLabel &&
        current.getAttribute("aria-label") === addedLabel
      )
        current.removeAttribute("aria-label");
      hide();
      addedLabel = null;
      current = null;
    };
    const refresh = () => {
      if (!current?.isConnected) {
        release();
        return;
      }
      // Suppress native titles on both the button and any hovered descendants.
      // Restore them on leaving so their original semantics remain available.
      const elements = [
        current,
        ...current.querySelectorAll<HTMLElement>("[title]"),
      ];
      for (const element of elements) {
        const title = element.getAttribute("title");
        if (title !== "") {
          titles.set(element, title);
          element.setAttribute("title", "");
        }
      }
      const hasText = !!current.innerText.trim();
      const label = (
        current.dataset.tooltip ||
        titles.get(current) ||
        current.getAttribute("aria-label") ||
        ""
      ).trim();
      if (!hasText && label && !current.hasAttribute("aria-label")) {
        addedLabel = label;
        current.setAttribute("aria-label", label);
      }
      if (hasText || !label || dismissed || current.closest("[inert]")) {
        hide();
        return;
      }
      const descriptions = new Set(
        (current.getAttribute("aria-describedby") || "")
          .split(/\s+/)
          .filter(Boolean),
      );
      descriptions.add(id);
      current.setAttribute("aria-describedby", [...descriptions].join(" "));
      const target = current;
      setTip((previous) =>
        previous?.target === target && previous.label === label
          ? previous
          : { target, label },
      );
    };
    const observer = new MutationObserver(refresh);
    const activate = (target: HTMLElement | null) => {
      if (target === current) return;
      release();
      current = target;
      dismissed = false;
      if (!current) return;
      refresh();
      if (current)
        observer.observe(current, {
          attributes: true,
          attributeFilter: ["title", "aria-label", "data-tooltip", "disabled"],
          childList: true,
          characterData: true,
          subtree: true,
        });
    };
    const over = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      focus = null;
      hover = button(event.target);
      activate(hover);
    };
    const out = (event: PointerEvent) => {
      const next = button(event.relatedTarget);
      if (next === hover) return;
      hover = next;
      activate(hover || focus);
    };
    const focused = (event: FocusEvent) => {
      const target = button(event.target);
      focus =
        document.documentElement.dataset.inputModality === "keyboard" &&
        target?.matches(":focus-visible")
          ? target
          : null;
      activate(focus || hover);
    };
    const blurred = () => {
      focus = null;
      activate(hover);
    };
    const dismiss = () => {
      dismissed = true;
      hide();
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismiss();
    };
    const leaveWindow = () => {
      hover = focus = null;
      release();
    };
    const disconnected = new MutationObserver(() => {
      if (current && !current.isConnected) leaveWindow();
    });
    disconnected.observe(document.body, { childList: true, subtree: true });
    document.addEventListener("pointerover", over, true);
    document.addEventListener("pointerout", out, true);
    document.addEventListener("pointerdown", dismiss, true);
    document.addEventListener("focusin", focused, true);
    document.addEventListener("focusout", blurred, true);
    document.addEventListener("keydown", key, true);
    document.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", dismiss);
    window.addEventListener("blur", leaveWindow);
    return () => {
      disconnected.disconnect();
      release();
      document.removeEventListener("pointerover", over, true);
      document.removeEventListener("pointerout", out, true);
      document.removeEventListener("pointerdown", dismiss, true);
      document.removeEventListener("focusin", focused, true);
      document.removeEventListener("focusout", blurred, true);
      document.removeEventListener("keydown", key, true);
      document.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("blur", leaveWindow);
    };
  }, [id]);

  useLayoutEffect(() => {
    const tooltip = tooltipRef.current;
    if (!tip || !tooltip) return;
    const target = tip.target.getBoundingClientRect();
    const box = tooltip.getBoundingClientRect();
    const x = Math.max(
      8,
      Math.min(
        innerWidth - box.width - 8,
        target.x + (target.width - box.width) / 2,
      ),
    );
    const below = target.bottom + 7;
    const y = Math.max(
      8,
      below + box.height <= innerHeight - 8
        ? below
        : target.top - box.height - 7,
    );
    setPosition({ x, y });
  }, [tip]);

  return tip
    ? createPortal(
        <div
          ref={tooltipRef}
          id={id}
          className="instant-tooltip"
          role="tooltip"
          style={{ left: position.x, top: position.y }}
        >
          {tip.label}
        </div>,
        document.body,
      )
    : null;
}
