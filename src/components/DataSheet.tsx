import { changeSheetStructure, type SheetAction } from "../lib/sheet-structure";
import { DEFAULT_BOARD_FONT_SIZE } from "../lib/board-defaults";
import { createPortal } from "react-dom";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  MAX_CHART_COLUMNS,
  MAX_CHART_ROWS,
  parseChartSheet,
  type ChartSpec,
} from "../lib/chart";
const cellStyle: CSSProperties = {
  display: "block",
  boxSizing: "border-box",
  width: "100%",
  minWidth: 120,
  maxWidth: 320,
  minHeight: 36,
  padding: "8px 10px",
  margin: 0,
  border: 0,
  borderRadius: 0,
  background: "transparent",
  color: "inherit",
  font: "inherit",
  lineHeight: "inherit",
  whiteSpace: "pre-wrap",
  overflowWrap: "anywhere",
  resize: "none",
  verticalAlign: "top",
  textAlign: "var(--item-text-align, left)" as CSSProperties["textAlign"],
};
function SheetCell({
  value,
  label,
  onCommit,
  onPaste,
  onNavigate,
}: {
  value: string;
  label: string;
  onCommit: (value: string) => void;
  onPaste: (text: string) => void;
  onNavigate: (
    key: string,
    shift: boolean,
    from: HTMLTextAreaElement,
  ) => boolean;
}) {
  const [draft, setDraft] = useState(value);
  const canceled = useRef(false);
  const caretEditing = useRef(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const pendingCaret = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (pendingCaret.current === null) return;
    inputRef.current?.setSelectionRange(
      pendingCaret.current,
      pendingCaret.current,
    );
    pendingCaret.current = null;
  }, [draft]);
  useEffect(() => setDraft(value), [value]);
  return (
    <textarea
      ref={inputRef}
      aria-label={label}
      rows={Math.max(1, draft.split("\n").length)}
      value={draft}
      spellCheck={false}
      style={cellStyle}
      onPointerDown={(e) => e.stopPropagation()}
      onFocus={() => {
        caretEditing.current = false;
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        caretEditing.current = true;
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={(e) => {
        if (!canceled.current && e.target.value !== value)
          onCommit(e.target.value);
        canceled.current = false;
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
        if (e.key === "Escape") {
          e.preventDefault();
          canceled.current = true;
          setDraft(value);
          e.currentTarget.blur();
        } else if (e.key === "F2") {
          e.preventDefault();
          caretEditing.current = true;
        } else if (e.key === "Enter" && e.altKey) {
          e.preventDefault();
          const input = e.currentTarget,
            start = input.selectionStart,
            end = input.selectionEnd;
          pendingCaret.current = start + 1;
          setDraft(draft.slice(0, start) + "\n" + draft.slice(end));
        } else if (
          e.key === "Enter" ||
          e.key === "Tab" ||
          (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(
            e.key,
          ) &&
            !caretEditing.current &&
            !e.shiftKey &&
            !e.altKey &&
            !e.ctrlKey &&
            !e.metaKey)
        ) {
          if (onNavigate(e.key, e.shiftKey, e.currentTarget)) {
            e.preventDefault();
            caretEditing.current = false;
          }
        }
      }}
      onPaste={(e) => {
        const text = e.clipboardData.getData("text/plain");
        if (/[\t\n\r]/.test(text)) {
          e.preventDefault();
          canceled.current = true;
          e.currentTarget.blur();
          onPaste(text);
        }
      }}
    />
  );
}
export function DataSheet({
  spec,
  onChange,
  ink = "#344b3c",
  fontSize = DEFAULT_BOARD_FONT_SIZE,
  lineHeight,
}: {
  spec: ChartSpec;
  onChange?: (text: string) => void;
  ink?: string;
  fontSize?: number;
  lineHeight?: number;
}) {
  const dark = ink === "#edf3e7";
  const muted = dark ? "#bac9ba" : "#87917f";
  const border = dark ? "#526555" : "#e4e9df";
  const head = dark ? "#2f483d" : "#f4f6ef";
  const [error, setError] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<string | null>(null);
  const [menu, setMenu] = useState<{
    x: number;
    y: number;
    row: number;
    column: number;
    columnActions: boolean;
  } | null>(null);
  useLayoutEffect(() => {
    if (!menu || !menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    menuRef.current.style.left = `${Math.max(8, Math.min(menu.x, window.innerWidth - rect.width - 8))}px`;
    menuRef.current.style.top = `${Math.max(8, Math.min(menu.y, window.innerHeight - rect.height - 8))}px`;
    menuRef.current
      .querySelector<HTMLButtonElement>("button:not(:disabled)")
      ?.focus({ preventScroll: true });
  }, [menu]);
  useEffect(() => {
    if (!menu) return;
    const dismiss = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenu(null);
    };
    const close = () => setMenu(null);
    document.addEventListener("pointerdown", dismiss, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", dismiss, true);
      window.removeEventListener("resize", close);
    };
  }, [menu]);
  const focusCell = (label: string) => {
    const cell = root.current?.querySelector<HTMLTextAreaElement>(
      `textarea[aria-label="${label}"]`,
    );
    cell?.focus({ preventScroll: true });
    cell?.select();
    const scroll =
      root.current?.querySelector<HTMLElement>(".data-sheet-scroll");
    if (scroll && cell) {
      const row = cell.closest("tr")!,
        column = cell.closest("th,td") as HTMLElement;
      const header = scroll.querySelector("thead")?.offsetHeight ?? 0;
      if (row.offsetTop < scroll.scrollTop + header)
        scroll.scrollTop = Math.max(0, row.offsetTop - header);
      else if (
        row.offsetTop + row.offsetHeight >
        scroll.scrollTop + scroll.clientHeight
      )
        scroll.scrollTop =
          row.offsetTop + row.offsetHeight - scroll.clientHeight;
      if (column.offsetLeft < scroll.scrollLeft)
        scroll.scrollLeft = column.offsetLeft;
      else if (
        column.offsetLeft + column.offsetWidth >
        scroll.scrollLeft + scroll.clientWidth
      )
        scroll.scrollLeft =
          column.offsetLeft + column.offsetWidth - scroll.clientWidth;
    }
  };
  useLayoutEffect(() => {
    if (!pendingFocus.current) return;
    const label = pendingFocus.current;
    pendingFocus.current = null;
    focusCell(label);
  }, [spec.data]);
  const navigate = (
    row: number,
    column: number,
    key: string,
    shift: boolean,
    from: HTMLTextAreaElement,
  ) => {
    const height = spec.data.length,
      width = spec.data[0].length;
    let nextRow = row,
      nextColumn = column;
    if (key === "Tab") {
      const index = row * width + column + (shift ? -1 : 1);
      if (index < 0 || index >= height * width) return false;
      nextRow = Math.floor(index / width);
      nextColumn = index % width;
    } else if (key === "Enter") nextRow += shift ? -1 : 1;
    else if (key === "ArrowUp") nextRow--;
    else if (key === "ArrowDown") nextRow++;
    else if (key === "ArrowLeft") nextColumn--;
    else if (key === "ArrowRight") nextColumn++;
    nextRow = Math.max(0, Math.min(height - 1, nextRow));
    nextColumn = Math.max(0, Math.min(width - 1, nextColumn));
    from.blur();
    focusCell(`${nextRow + 1}행 ${nextColumn + 1}열`);
    return true;
  };
  const update = (data: string[][]) => {
    setError("");
    onChange?.(JSON.stringify({ ...spec, data }));
  };
  const structure = (action: SheetAction) => {
    if (!menu) return;
    try {
      const result = changeSheetStructure(spec, action, menu.row, menu.column);
      pendingFocus.current = `${result.focus.row + 1}행 ${result.focus.column + 1}열`;
      setMenu(null);
      setError("");
      onChange?.(JSON.stringify(result.sheet));
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "시트를 수정하지 못했어요.",
      );
      setMenu(null);
    }
  };
  const paste = (text: string, row: number, column: number) => {
    try {
      const incoming = parseChartSheet(text);
      if (row === 0 && column === 0) {
        if (incoming.length < 2)
          throw Error("머리글과 데이터를 함께 붙여넣어 주세요.");
        update(incoming);
        return;
      }
      const height = Math.max(spec.data.length, row + incoming.length),
        width = Math.max(spec.data[0].length, column + incoming[0].length);
      if (height > MAX_CHART_ROWS + 1 || width > MAX_CHART_COLUMNS)
        throw Error("최대 1,000행, 30열까지 입력할 수 있어요.");
      const data = Array.from({ length: height }, (_, r) =>
        Array.from({ length: width }, (_, c) => spec.data[r]?.[c] ?? ""),
      );
      incoming.forEach((line, r) =>
        line.forEach((cell, c) => {
          data[row + r][column + c] = cell;
        }),
      );
      update(data);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "붙여넣을 데이터를 확인해 주세요.",
      );
    }
  };
  return (
    <div
      ref={root}
      className="data-sheet-view"
      onContextMenu={(e) => {
        if (!onChange) return;
        e.preventDefault();
        e.stopPropagation();
        if (
          document.activeElement instanceof HTMLTextAreaElement &&
          root.current?.contains(document.activeElement)
        )
          document.activeElement.blur();
        const rect = (e.target as Element).getBoundingClientRect();
        const target = (e.target as Element).closest<HTMLElement>(
          "[data-sheet-row]",
        );
        setMenu({
          x: e.clientX || rect.left + 10,
          y: e.clientY || rect.top + 10,
          row: target ? Number(target.dataset.sheetRow) : spec.data.length - 1,
          column: target
            ? Number(target.dataset.sheetColumn ?? 0)
            : spec.data[0].length - 1,
          columnActions: !target || target.dataset.sheetColumn !== undefined,
        });
      }}
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        borderRadius: "inherit",
        background: "transparent",
        color: ink,
        fontFamily: "inherit",
        fontSize,
        lineHeight: lineHeight ?? "var(--item-line-height, 1.5)",
      }}
    >
      <div
        style={{
          padding: "12px 16px",
          flexShrink: 0,
          borderBottom: `1px solid ${border}`,
        }}
      >
        <h3
          style={{
            margin: 0,
            fontSize: "1.3em",
            lineHeight: 1.5,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {spec.title || "데이터 시트"}
        </h3>
        <div style={{ color: muted, fontSize: "0.77em" }}>
          {spec.data.length - 1}행 × {spec.data[0].length}열
        </div>
        {error && (
          <div role="alert" style={{ fontSize: "0.85em", color: "#a34d3e" }}>
            {error}
          </div>
        )}
      </div>
      <div
        className="data-sheet-scroll"
        tabIndex={0}
        aria-label="데이터 시트 스크롤"
        style={{
          minHeight: 0,
          flex: 1,
          overflow: "auto",
          overscrollBehavior: "contain",
          touchAction: "pan-x pan-y",
        }}
        onPointerDown={(e) => {
          if (e.pointerType === "touch" || e.target === e.currentTarget)
            e.stopPropagation();
        }}
        onKeyDown={(e) => {
          if (
            [
              "ArrowUp",
              "ArrowDown",
              "ArrowLeft",
              "ArrowRight",
              "PageUp",
              "PageDown",
              "Home",
              "End",
            ].includes(e.key)
          )
            e.stopPropagation();
        }}
      >
        <table
          aria-label={`${spec.title || "데이터 시트"} · 데이터 시트`}
          style={{
            borderCollapse: "separate",
            borderSpacing: 0,
            width: "100%",
            tableLayout: "auto",
          }}
        >
          <thead>
            <tr>
              {spec.showRowNumbers !== false && (
                <th
                  data-sheet-row={0}
                  style={{
                    background: head,
                    position: "sticky",
                    top: 0,
                    zIndex: 1,
                    minWidth: 32,
                    fontSize: "0.77em",
                    fontWeight: 400,
                    borderBottom: `1px solid ${border}`,
                  }}
                >
                  #
                </th>
              )}
              {spec.data[0].map((value, column) => (
                <th
                  scope="col"
                  data-sheet-row={0}
                  data-sheet-column={column}
                  key={column}
                  style={{
                    position: "sticky",
                    top: 0,
                    zIndex: 1,
                    textAlign: "left",
                    padding: 0,
                    background: head,
                    borderBottom: `1px solid ${border}`,
                    borderLeft: `1px solid ${border}`,
                  }}
                >
                  {onChange ? (
                    <SheetCell
                      label={`1행 ${column + 1}열`}
                      onNavigate={(key, shift, from) =>
                        navigate(0, column, key, shift, from)
                      }
                      value={value}
                      onCommit={(value) =>
                        update(
                          spec.data.map((row, r) =>
                            r === 0
                              ? row.map((cell, c) =>
                                  c === column ? value : cell,
                                )
                              : row,
                          ),
                        )
                      }
                      onPaste={(text) => paste(text, 0, column)}
                    />
                  ) : (
                    <div style={cellStyle}>{value}</div>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {spec.data.slice(1).map((row, index) => (
              <tr key={index}>
                {spec.showRowNumbers !== false && (
                  <th
                    scope="row"
                    data-sheet-row={index + 1}
                    style={{
                      padding: "8px 6px",
                      verticalAlign: "top",
                      background: dark ? "#2b4137" : "#fafbf7",
                      borderBottom: `1px solid ${border}`,
                      fontSize: "0.77em",
                      fontWeight: 400,
                      color: muted,
                    }}
                  >
                    {index + 1}
                  </th>
                )}
                {row.map((value, column) => (
                  <td
                    key={column}
                    data-sheet-row={index + 1}
                    data-sheet-column={column}
                    style={{
                      padding: 0,
                      verticalAlign: "top",
                      borderBottom: `1px solid ${border}`,
                      borderLeft: `1px solid ${border}`,
                    }}
                  >
                    {onChange ? (
                      <SheetCell
                        label={`${index + 2}행 ${column + 1}열`}
                        onNavigate={(key, shift, from) =>
                          navigate(index + 1, column, key, shift, from)
                        }
                        value={value}
                        onCommit={(value) =>
                          update(
                            spec.data.map((row, r) =>
                              r === index + 1
                                ? row.map((cell, c) =>
                                    c === column ? value : cell,
                                  )
                                : row,
                            ),
                          )
                        }
                        onPaste={(text) => paste(text, index + 1, column)}
                      />
                    ) : (
                      <div style={cellStyle}>{value}</div>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {menu &&
        onChange &&
        createPortal(
          <div
            ref={menuRef}
            className="sheet-context-menu"
            role="menu"
            aria-label="데이터 시트 메뉴"
            style={{ left: menu.x, top: menu.y }}
            onPointerDown={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onKeyDown={(e) => {
              e.stopPropagation();
              const buttons = [
                ...menuRef.current!.querySelectorAll<HTMLButtonElement>(
                  "button:not(:disabled)",
                ),
              ];
              const index = buttons.indexOf(
                document.activeElement as HTMLButtonElement,
              );
              if (e.key === "Escape" || e.key === "Tab") {
                setMenu(null);
                if (e.key === "Escape") {
                  e.preventDefault();
                  root.current
                    ?.querySelector<HTMLElement>(".data-sheet-scroll")
                    ?.focus({ preventScroll: true });
                }
              } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                buttons[
                  (index + (e.key === "ArrowDown" ? 1 : -1) + buttons.length) %
                    buttons.length
                ]?.focus();
              }
            }}
          >
            <button
              role="menuitem"
              disabled={
                spec.data.length >= MAX_CHART_ROWS + 1 || menu.row === 0
              }
              onClick={() => structure("row-above")}
            >
              위에 행 추가
            </button>
            <button
              role="menuitem"
              disabled={spec.data.length >= MAX_CHART_ROWS + 1}
              onClick={() => structure("row-below")}
            >
              아래에 행 추가
            </button>
            <button
              role="menuitem"
              disabled={
                !menu.columnActions || spec.data[0].length >= MAX_CHART_COLUMNS
              }
              onClick={() => structure("column-left")}
            >
              왼쪽에 열 추가
            </button>
            <button
              role="menuitem"
              disabled={
                !menu.columnActions || spec.data[0].length >= MAX_CHART_COLUMNS
              }
              onClick={() => structure("column-right")}
            >
              오른쪽에 열 추가
            </button>
            <div role="separator" />
            <button
              role="menuitem"
              disabled={menu.row === 0 || spec.data.length <= 2}
              onClick={() => structure("delete-row")}
            >
              현재 행 삭제
            </button>
            <button
              role="menuitem"
              disabled={!menu.columnActions || spec.data[0].length <= 1}
              onClick={() => structure("delete-column")}
            >
              현재 열 삭제
            </button>
          </div>,
          document.body,
        )}
    </div>
  );
}
