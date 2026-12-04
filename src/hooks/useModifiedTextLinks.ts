import { useEffect, useRef, useState } from "react";
import type { MouseEvent, PointerEvent } from "react";
import { textLinkAtPoint } from "../lib/text-links";

export function useModifiedTextLinks() {
  const [modifier, setModifier] = useState(false);
  const pending = useRef<{
    url: string;
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);
  useEffect(() => {
    const update = (event: KeyboardEvent) =>
      setModifier(event.metaKey || event.ctrlKey);
    const clear = () => {
      setModifier(false);
    };
    document.addEventListener("keydown", update, true);
    document.addEventListener("keyup", update, true);
    window.addEventListener("blur", clear);
    return () => {
      document.removeEventListener("keydown", update, true);
      document.removeEventListener("keyup", update, true);
      window.removeEventListener("blur", clear);
    };
  }, []);
  return {
    modifier,
    onPointerDownCapture(event: PointerEvent) {
      pending.current = null;
      if (event.button !== 0 || !(event.metaKey || event.ctrlKey)) return;
      const url = textLinkAtPoint(event);
      if (!url) return;
      pending.current = {
        url,
        x: event.clientX,
        y: event.clientY,
        moved: false,
      };
      event.preventDefault();
      event.stopPropagation();
    },
    onPointerMoveCapture(event: PointerEvent) {
      const down = pending.current;
      if (
        down &&
        Math.hypot(event.clientX - down.x, event.clientY - down.y) > 5
      )
        down.moved = true;
    },
    onPointerUpCapture(event: PointerEvent) {
      const down = pending.current;
      if (!down) return;
      event.preventDefault();
      event.stopPropagation();
      if (!down.moved && (event.metaKey || event.ctrlKey))
        window.open(down.url, "_blank", "noopener,noreferrer");
    },
    onContextMenuCapture(event: MouseEvent) {
      // macOS translates Control+click into a context-menu event, not click.
      if (
        (event.metaKey || event.ctrlKey) &&
        (pending.current || textLinkAtPoint(event))
      ) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
    onPointerCancelCapture() {
      pending.current = null;
    },
    onClickCapture(event: MouseEvent) {
      const down = pending.current;
      pending.current = null;
      if (!down) return;
      event.preventDefault();
      event.stopPropagation();
    },
    onDoubleClickCapture(event: MouseEvent) {
      if ((event.metaKey || event.ctrlKey) && textLinkAtPoint(event)) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
  };
}
