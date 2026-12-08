import {
  CalendarMonthlyGoals,
  CalendarMonthlyGoalsDialog,
} from "./CalendarMonthlyGoals";
import { CalendarRecordDialog } from "./CalendarRecordDialog";
import {
  hasKoreanHolidayData,
  koreanHolidayNames,
} from "../lib/korean-holidays";
import { useRef, useState } from "react";
import {
  CalendarDays,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  NotebookPen,
  Settings2,
  Target,
  Trash2,
} from "lucide-react";
import { CalendarStickerPicker } from "./CalendarStickerPicker";
import { CalendarSticker } from "./CalendarSticker";
import { calendarStickerLabel } from "../lib/calendar-sticker";
import {
  EMPTY_CALENDAR_ENTRY,
  calendarMonthDays,
  calendarMonthlyNotes,
  calendarToday,
  calendarStickerPalette,
  readCalendar,
  shiftCalendarMonth,
  updateCalendarEntry,
  validCalendarMonth,
  writeCalendar,
  type CalendarEntry,
} from "../lib/calendar";

export function CalendarItem({
  text,
  onChange,
  draft = false,
  fontSize,
}: {
  text: string;
  onChange?: (text: string, history?: boolean) => void;
  draft?: boolean;
  fontSize?: number;
}) {
  const titleTyping = useRef(false);
  const [configuringStickers, setConfiguringStickers] = useState(false);
  const [recordOpen, setRecordOpen] = useState(false);
  const [managingGoals, setManagingGoals] = useState(false);
  const data = readCalendar(text);
  const stickerPalette = calendarStickerPalette(data);
  const today = calendarToday();
  const [browsingMonth, setBrowsingMonth] = useState<string | null>(null);
  const month = onChange ? data.month : (browsingMonth ?? data.month);
  const [selected, setSelected] = useState(today);
  const date = selected.startsWith(`${month}-`) ? selected : `${month}-01`;
  const entry = data.entries[date] ?? EMPTY_CALENDAR_ENTRY;
  const days = calendarMonthDays(month);
  const weeks = days.length / 7;
  const monthlyNotes = calendarMonthlyNotes(data, month);
  const changeMonth = (next: string) => {
    if (!validCalendarMonth(next)) return;
    if (onChange) onChange(writeCalendar({ ...data, month: next }));
    else setBrowsingMonth(next);
    setSelected(next === today.slice(0, 7) ? today : `${next}-01`);
  };
  const previous = shiftCalendarMonth(month, -1);
  const next = shiftCalendarMonth(month, 1);
  const recordedDays = Object.keys(data.entries).filter((day) =>
    day.startsWith(`${month}-`),
  ).length;
  return (
    <div
      className="calendar-item"
      style={{ fontSize }}
      data-month={month}
      data-date={date}
      onDoubleClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (
          draft &&
          !event.nativeEvent.isComposing &&
          (event.key === "Escape" ||
            (event.key === "Enter" && (event.metaKey || event.ctrlKey)))
        )
          return;
        if (
          event.target instanceof HTMLInputElement ||
          event.target instanceof HTMLTextAreaElement ||
          (!event.metaKey &&
            !event.ctrlKey &&
            [
              "Enter",
              " ",
              "Backspace",
              "Delete",
              "ArrowUp",
              "ArrowDown",
              "ArrowLeft",
              "ArrowRight",
            ].includes(event.key))
        )
          event.stopPropagation();
      }}
    >
      <div className="calendar-heading">
        <CalendarDays size={18} />
        <input
          className="calendar-title"
          aria-label="캘린더 제목"
          value={data.title}
          placeholder="하루 기록"
          onFocus={() => {
            titleTyping.current = false;
          }}
          onChange={(event) => {
            onChange?.(
              writeCalendar({ ...data, title: event.target.value }),
              !titleTyping.current,
            );
            titleTyping.current = true;
          }}
          maxLength={120}
          readOnly={!onChange}
          onPointerDown={(event) => event.stopPropagation()}
          onBlur={(event) => {
            const title = event.target.value.trim() || "하루 기록";
            if (title !== data.title)
              onChange?.(
                writeCalendar({ ...data, title }),
                !titleTyping.current,
              );
            titleTyping.current = false;
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing)
              event.currentTarget.blur();
          }}
        />
        <span className="calendar-record-count">
          이번 달 {recordedDays}일 기록
        </span>
        {onChange && (
          <button
            type="button"
            aria-label="월간 목표 관리"
            title="월간 목표 관리"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => setManagingGoals(true)}
          >
            <Target size={15} />
          </button>
        )}
        {onChange && (
          <button
            type="button"
            aria-label="캘린더 스티커 설정"
            title="캘린더 스티커 설정"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => setConfiguringStickers(true)}
          >
            <Settings2 size={15} />
          </button>
        )}
      </div>
      {onChange && managingGoals && (
        <CalendarMonthlyGoalsDialog
          month={month}
          goals={monthlyNotes}
          onClose={() => setManagingGoals(false)}
          onApply={(goals) => {
            const next = { ...data.monthlyNotes };
            if (goals.length) next[month] = goals;
            else delete next[month];
            if (JSON.stringify(goals) !== JSON.stringify(monthlyNotes))
              onChange(writeCalendar({ ...data, monthlyNotes: next }));
            setManagingGoals(false);
          }}
        />
      )}
      {onChange && configuringStickers && (
        <CalendarStickerPicker
          stickers={stickerPalette}
          onClose={() => setConfiguringStickers(false)}
          onApply={(stickers) => {
            if (
              data.stickerPalette === undefined ||
              JSON.stringify(stickers) !== JSON.stringify(stickerPalette)
            )
              onChange(writeCalendar({ ...data, stickerPalette: stickers }));
            setConfiguringStickers(false);
          }}
        />
      )}
      <div
        className="calendar-navigation"
        onPointerDown={(event) => event.stopPropagation()}
      >
        <div className="calendar-month-controls">
          <button
            type="button"
            aria-label="이전 달"
            disabled={!previous}
            onClick={() => previous && changeMonth(previous)}
          >
            <ChevronLeft size={16} />
          </button>
          <label className="calendar-month-label">
            <input
              type="month"
              aria-label="표시할 월"
              min="1000-01"
              max="9999-12"
              value={month}
              onChange={(event) => changeMonth(event.target.value)}
            />
          </label>
          <button
            type="button"
            aria-label="다음 달"
            disabled={!next}
            onClick={() => next && changeMonth(next)}
          >
            <ChevronRight size={16} />
          </button>
          <button
            type="button"
            className="calendar-today"
            aria-label="오늘"
            title="오늘로 이동"
            onClick={() => changeMonth(today.slice(0, 7))}
          >
            <CalendarCheck2 size={14} />
          </button>
        </div>
        <CalendarMonthlyGoals month={month} goals={monthlyNotes} />
      </div>
      <div
        className="calendar-content"
        onPointerDown={(event) => event.stopPropagation()}
      >
        <div className="calendar-weekdays" aria-hidden="true">
          {["일", "월", "화", "수", "목", "금", "토"].map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
        <div
          className="calendar-grid"
          style={{
            gridTemplateRows: `repeat(${weeks}, minmax(3.8333333333em, 1fr))`,
            flexBasis: `calc(${weeks * (46 / 12)}em + ${(weeks - 1) * 3}px)`,
          }}
          role="group"
          aria-label={`${month} 날짜`}
        >
          {days.map((day, index) =>
            day ? (
              <button
                type="button"
                className="calendar-day"
                data-holiday={koreanHolidayNames(day).length > 0}
                key={day}
                data-today={day === today}
                aria-pressed={date === day}
                aria-label={`${day}${data.entries[day] ? " 기록 있음" : ""}`}
                title={[
                  day,
                  ...koreanHolidayNames(day),
                  data.entries[day]?.keyword,
                  data.entries[day]?.diary.trim() ? "일기 작성됨" : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
                aria-description={
                  koreanHolidayNames(day).join(", ") || undefined
                }
                onClick={() => {
                  setSelected(day);
                  setRecordOpen(true);
                }}
              >
                <span className="calendar-day-top">
                  <span className="calendar-day-number">
                    {Number(day.slice(-2))}
                  </span>
                  {data.entries[day]?.keyword && (
                    <span className="calendar-day-keyword">
                      {data.entries[day].keyword}
                    </span>
                  )}
                </span>
                {koreanHolidayNames(day).length > 0 && (
                  <span className="calendar-day-holiday">
                    {koreanHolidayNames(day).join(" · ")}
                  </span>
                )}
                <span
                  className="calendar-day-stickers"
                  style={{
                    fontSize:
                      (data.entries[day]?.stickers.length ?? 0) >= 4 ? 10 : 12,
                  }}
                >
                  {data.entries[day]?.stickers.map((sticker) => (
                    <CalendarSticker key={sticker} sticker={sticker} />
                  ))}
                </span>
                {data.entries[day]?.diary.trim() && (
                  <span
                    className="calendar-day-diary-indicator"
                    role="img"
                    aria-label="일기 작성됨"
                    title="일기 작성됨"
                  >
                    <NotebookPen size={10} />
                  </span>
                )}
              </button>
            ) : (
              <span className="calendar-day-empty" key={`empty-${index}`} />
            ),
          )}
        </div>
        {!hasKoreanHolidayData(month) && (
          <p className="calendar-holiday-info">
            {month.slice(0, 4)}년 공휴일 자료는 아직 제공되지 않아요.
          </p>
        )}
        {recordOpen && (
          <CalendarRecordDialog
            date={date}
            onClose={() => setRecordOpen(false)}
          >
            <CalendarDayEditor
              key={date}
              date={date}
              draft={draft}
              entry={entry}
              stickerPalette={stickerPalette}
              onChange={
                onChange
                  ? (value, history) =>
                      onChange(
                        writeCalendar(updateCalendarEntry(data, date, value)),
                        history,
                      )
                  : undefined
              }
            />
          </CalendarRecordDialog>
        )}
      </div>
    </div>
  );
}

function CalendarDayEditor({
  date,
  entry,
  onChange,
  draft,
  stickerPalette,
}: {
  date: string;
  entry: CalendarEntry;
  draft: boolean;
  stickerPalette: string[];
  onChange?: (entry: CalendarEntry, history?: boolean) => void;
}) {
  const typing = useRef(false);
  const typingKeyword = useRef(false);
  const stickerChoices = [
    ...stickerPalette,
    ...entry.stickers.filter((sticker) => !stickerPalette.includes(sticker)),
  ];
  return (
    <section className="calendar-day-editor" aria-label={`${date} 하루 기록`}>
      <div className="calendar-day-editor-heading">
        <strong>
          {Number(date.slice(5, 7))}월 {Number(date.slice(8))}일
        </strong>
        <span>오늘 남기고 싶은 작은 순간</span>
        {onChange &&
          (entry.stickers.length > 0 || entry.diary || entry.keyword) && (
            <button
              type="button"
              aria-label="이 날짜 기록 지우기"
              title="이 날짜 기록 지우기"
              onClick={() => onChange(EMPTY_CALENDAR_ENTRY)}
            >
              <Trash2 size={13} />
            </button>
          )}
      </div>
      {koreanHolidayNames(date).length > 0 && (
        <p className="calendar-record-holiday">
          {koreanHolidayNames(date).join(" · ")}
        </p>
      )}
      <div className="calendar-day-tools">
        {onChange ? (
          <label className="calendar-keyword-field">
            <span>키워드</span>
            <input
              aria-label={`${date} 키워드`}
              placeholder="예: 운동, 독서"
              maxLength={40}
              value={entry.keyword ?? ""}
              onFocus={() => {
                typingKeyword.current = false;
              }}
              onBlur={() => {
                typingKeyword.current = false;
              }}
              onChange={(event) => {
                onChange(
                  { ...entry, keyword: event.target.value },
                  !typingKeyword.current,
                );
                typingKeyword.current = true;
              }}
            />
          </label>
        ) : (
          entry.keyword && (
            <p className="calendar-keyword-readonly">{entry.keyword}</p>
          )
        )}
        {onChange ? (
          <div
            className="calendar-sticker-picker"
            role="group"
            aria-label="한 일 스티커"
          >
            {stickerChoices.map((sticker) => (
              <button
                type="button"
                key={sticker}
                aria-label={`${calendarStickerLabel(sticker)} 스티커 ${entry.stickers.includes(sticker) ? "제거" : "붙이기"}`}
                title={calendarStickerLabel(sticker)}
                aria-pressed={entry.stickers.includes(sticker)}
                disabled={
                  entry.stickers.length >= 4 &&
                  !entry.stickers.includes(sticker)
                }
                onClick={() =>
                  onChange({
                    ...entry,
                    stickers: entry.stickers.includes(sticker)
                      ? entry.stickers.filter((value) => value !== sticker)
                      : [...entry.stickers, sticker],
                  })
                }
              >
                <CalendarSticker sticker={sticker} />
              </button>
            ))}
            {!stickerChoices.length && (
              <p className="calendar-sticker-empty">
                상단 스티커 설정에서 사용할 스티커를 골라 주세요.
              </p>
            )}
          </div>
        ) : (
          <div className="calendar-selected-stickers">
            {entry.stickers.map((sticker) => (
              <CalendarSticker key={sticker} sticker={sticker} />
            ))}
          </div>
        )}
      </div>
      {onChange ? (
        <textarea
          aria-label={`${date} 일기`}
          placeholder="무엇을 했나요? 오늘의 기분이나 짧은 일기를 남겨 보세요."
          maxLength={5000}
          rows={3}
          value={entry.diary}
          onFocus={() => {
            typing.current = false;
          }}
          onBlur={() => {
            typing.current = false;
          }}
          onChange={(event) => {
            onChange({ ...entry, diary: event.target.value }, !typing.current);
            typing.current = true;
          }}
        />
      ) : (
        <p className="calendar-diary-readonly">
          {entry.diary || "아직 남긴 기록이 없어요."}
        </p>
      )}
      {onChange && (
        <div className="calendar-entry-hint">
          <span>
            스티커는 하루에 4개까지 ·{" "}
            {draft ? "적용하면 저장돼요" : "자동 저장"}
          </span>
          <span>{entry.diary.length}/5,000</span>
        </div>
      )}
    </section>
  );
}
