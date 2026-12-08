export type TodoEntry = { text: string; done: boolean };
export type TodoList = { title: string; tasks: TodoEntry[] };

export const DEFAULT_TODO = "# 할 일\n\n- [ ] 첫 번째 할 일을 적어 보세요";

/** Keep source indices stable so editing and deleting still target the right row. */
export const todoTaskOrder = (tasks: TodoEntry[]) =>
  tasks
    .map((task, index) => ({ task, index }))
    .sort((a, b) => Number(a.task.done) - Number(b.task.done));

/** Markdown keeps lists readable in exports, search and the content editor. */
export function readTodo(text: string): TodoList {
  let title = "할 일";
  const tasks: TodoEntry[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    if (/^#\s/.test(line) && tasks.length === 0) {
      title = line.replace(/^#\s+/, "").trim() || "할 일";
      continue;
    }
    const task = line.match(/^\s*[-*]\s+\[([ xX])\]\s*(.*)$/);
    tasks.push({
      text: task ? task[2] : line.trim(),
      done: !!task && task[1] !== " ",
    });
  }
  return { title, tasks };
}

export function writeTodo({ title, tasks }: TodoList): string {
  return `# ${title.trim() || "할 일"}\n\n${tasks.map((task) => `- [${task.done ? "x" : " "}] ${task.text.replace(/[\r\n]+/g, " ")}`).join("\n")}`;
}
