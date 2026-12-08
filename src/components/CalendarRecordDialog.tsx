import { useLayoutEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

export function CalendarRecordDialog({
  date,
  onClose,
  children,
}: {
  date: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current!;
    const previous = document.activeElement;
    element.showModal();
    return () => {
      element.close();
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true });
    };
  }, []);
  return createPortal(
    <dialog
      ref={dialog}
      className="calendar-sticker-dialog calendar-record-dialog"
      aria-label={`${date} 하루 기록`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        event.stopPropagation();
        if (event.target === event.currentTarget) onClose();
      }}
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <div className="calendar-sticker-dialog-heading">
        <h2>하루 기록</h2>
        <button type="button" aria-label="날짜 기록 닫기" onClick={onClose}>
          <X size={19} />
        </button>
      </div>
      <div className="calendar-record-dialog-content">{children}</div>
    </dialog>,
    document.body,
  );
}
