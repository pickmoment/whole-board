import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, X } from "lucide-react";
import { AssetLibrary } from "./AssetLibrary";
import { CalendarSticker } from "./CalendarSticker";
import {
  calendarStickerFromAsset,
  calendarStickerLabel,
} from "../lib/calendar-sticker";

export function CalendarStickerPicker({
  stickers,
  onApply,
  onClose,
}: {
  stickers: string[];
  onApply: (stickers: string[]) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [color, setColor] = useState("#e1ebdd");
  const [selected, setSelected] = useState(stickers);
  const toggle = (sticker: string) =>
    setSelected((current) =>
      current.includes(sticker)
        ? current.filter((value) => value !== sticker)
        : [...current, sticker],
    );
  useLayoutEffect(() => {
    const element = dialog.current!;
    const previous = document.activeElement;
    element.showModal();
    element
      .querySelector<HTMLInputElement>('input[aria-label="아이콘·이모지 검색"]')
      ?.focus();
    return () => {
      element.close();
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true });
    };
  }, []);
  return createPortal(
    <dialog
      ref={dialog}
      className="calendar-sticker-dialog"
      aria-label="캘린더 스티커 설정"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        event.stopPropagation();
        if (event.target === event.currentTarget) onClose();
      }}
      onPointerDown={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
    >
      <div className="calendar-sticker-dialog-heading">
        <div>
          <h2>캘린더 스티커 설정</h2>
          <p>
            자주 사용할 스티커를 미리 골라 두고, 날짜마다 간편하게 붙이세요.
          </p>
        </div>
        <button type="button" aria-label="스티커 설정 닫기" onClick={onClose}>
          <X size={19} />
        </button>
      </div>
      <div
        className="calendar-configured-stickers"
        role="group"
        aria-label="사용할 스티커 목록"
      >
        {selected.map((sticker) => (
          <button
            type="button"
            key={sticker}
            aria-label={`${calendarStickerLabel(sticker)} 설정에서 제외`}
            title={`${calendarStickerLabel(sticker)} 설정에서 제외`}
            onClick={() => toggle(sticker)}
          >
            <CalendarSticker sticker={sticker} />
            <X size={11} />
          </button>
        ))}
        {!selected.length && <p>아래에서 사용할 스티커를 골라 주세요.</p>}
      </div>
      <div className="calendar-asset-picker">
        <AssetLibrary
          colors={[
            "#ffffff",
            "#f5e7a4",
            "#e1ebdd",
            "#e1e7f2",
            "#f2dce4",
            "#243e35",
          ]}
          color={color}
          onColor={setColor}
          isSelected={(asset) =>
            selected.includes(calendarStickerFromAsset(asset) ?? "")
          }
          hint="클릭해서 스티커 선택·해제"
          onAdd={(asset) => {
            const sticker = calendarStickerFromAsset(asset);
            if (sticker) toggle(sticker);
          }}
        />
      </div>
      <div className="calendar-sticker-dialog-footer">
        <span>{selected.length}개 선택</span>
        <button type="button" className="secondary-button" onClick={onClose}>
          취소
        </button>
        <button
          type="button"
          className="primary-button"
          onClick={() => onApply(selected)}
        >
          <Check size={15} />
          적용
        </button>
      </div>
    </dialog>,
    document.body,
  );
}
