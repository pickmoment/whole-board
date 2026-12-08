import { useState } from "react";
import { ListTodo, ListX, Plus, Trash2, X } from "lucide-react";
import {
  readTodo,
  writeTodo,
  todoTaskOrder,
  type TodoList as TodoData,
} from "../lib/todo";

export function TodoList({
  text,
  onChange,
}: {
  text: string;
  onChange?: (text: string) => void;
}) {
  const list = readTodo(text);
  const [draft, setDraft] = useState("");
  const completed = list.tasks.filter((task) => task.done).length;
  const save = (next: TodoData) => {
    const value = writeTodo(next);
    if (value !== text) onChange?.(value);
  };
  return (
    <div
      className="todo-list"
      onKeyDown={(event) => {
        if (
          event.target instanceof HTMLInputElement ||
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
      onDoubleClick={(event) => event.stopPropagation()}
    >
      <div className="todo-heading">
        <ListTodo size={17} />
        <input
          key={list.title}
          className="todo-title"
          aria-label="할 일 제목"
          defaultValue={list.title}
          readOnly={!onChange}
          onPointerDown={(event) => event.stopPropagation()}
          onBlur={(event) => save({ ...list, title: event.target.value })}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing)
              event.currentTarget.blur();
          }}
        />
        <span className="todo-count" aria-live="polite">
          {completed}/{list.tasks.length} 완료
        </span>
        {onChange && (
          <div
            className="todo-actions"
            onPointerDown={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              aria-label="완료 항목 삭제"
              title="완료 항목 삭제"
              disabled={!completed}
              onClick={() =>
                save({
                  ...list,
                  tasks: list.tasks.filter((task) => !task.done),
                })
              }
            >
              <ListX size={15} />
            </button>
            <button
              type="button"
              aria-label="전체 삭제"
              title="전체 삭제"
              disabled={!list.tasks.length}
              onClick={() => save({ ...list, tasks: [] })}
            >
              <Trash2 size={15} />
            </button>
          </div>
        )}
      </div>
      <progress
        aria-label="할 일 진행률"
        value={completed}
        max={list.tasks.length || 1}
      />
      <div className="todo-tasks">
        {list.tasks.length === 0 && (
          <p className="todo-empty">새로운 할 일을 추가해 보세요.</p>
        )}
        {todoTaskOrder(list.tasks).map(({ task, index }, position) => (
          <div
            className="todo-row"
            data-done={task.done}
            key={index}
            onPointerDown={(event) => event.stopPropagation()}
          >
            <input
              type="checkbox"
              aria-label={`${task.text || `${position + 1}번째 할 일`} 완료`}
              checked={task.done}
              disabled={!onChange}
              onChange={(event) =>
                save({
                  ...list,
                  tasks: list.tasks.map((entry, i) =>
                    i === index
                      ? { ...entry, done: event.target.checked }
                      : entry,
                  ),
                })
              }
            />
            <input
              key={task.text}
              className="todo-task-text"
              aria-label={`${position + 1}번째 할 일`}
              defaultValue={task.text}
              readOnly={!onChange}
              onBlur={(event) =>
                save({
                  ...list,
                  tasks: list.tasks.map((entry, i) =>
                    i === index
                      ? { ...entry, text: event.target.value }
                      : entry,
                  ),
                })
              }
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.nativeEvent.isComposing)
                  event.currentTarget.blur();
              }}
            />
            {onChange && (
              <button
                type="button"
                aria-label={`${position + 1}번째 할 일 삭제`}
                title="할 일 삭제"
                onClick={() =>
                  save({
                    ...list,
                    tasks: list.tasks.filter((_, i) => i !== index),
                  })
                }
              >
                <X size={14} />
              </button>
            )}
          </div>
        ))}
      </div>
      {onChange && (
        <form
          className="todo-add"
          onPointerDown={(event) => event.stopPropagation()}
          onSubmit={(event) => {
            event.preventDefault();
            if (!draft.trim()) return;
            save({
              ...list,
              tasks: [...list.tasks, { text: draft.trim(), done: false }],
            });
            setDraft("");
          }}
        >
          <input
            aria-label="새 할 일"
            placeholder="할 일 입력 후 Enter"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && event.nativeEvent.isComposing)
                event.preventDefault();
            }}
          />
          <button
            type="submit"
            aria-label="할 일 추가"
            disabled={!draft.trim()}
          >
            <Plus size={16} />
          </button>
        </form>
      )}
    </div>
  );
}
