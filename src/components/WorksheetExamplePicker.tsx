import { useState } from "react";
import { BookOpen } from "lucide-react";
import {
  WORKSHEET_EXAMPLES,
  WORKSHEET_EXAMPLE_CATEGORIES,
} from "../lib/math-worksheet-examples";
import type { MathWorksheet } from "../lib/math-worksheet";

export function WorksheetExamplePicker({
  onUse,
}: {
  onUse: (sheet: MathWorksheet) => void;
}) {
  const [selected, setSelected] = useState("fractions");
  const example = WORKSHEET_EXAMPLES.find((entry) => entry.id === selected)!;
  return (
    <section
      className="worksheet-example-picker"
      aria-label="영역별 문제 풀이 예제"
    >
      <label htmlFor="worksheet-example">
        영역별 풀이 예제 · {WORKSHEET_EXAMPLES.length}개
      </label>
      <div>
        <select
          id="worksheet-example"
          aria-label="문제 풀이 예제"
          value={selected}
          onChange={(event) => setSelected(event.target.value)}
        >
          {WORKSHEET_EXAMPLE_CATEGORIES.map((category) => (
            <optgroup key={category} label={category}>
              {WORKSHEET_EXAMPLES.filter(
                (entry) => entry.category === category,
              ).map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.title}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <button type="button" onClick={() => onUse(example.create())}>
          <BookOpen size={13} />
          풀이 예제 불러오기
        </button>
      </div>
      <p>{example.description}</p>
      <details className="worksheet-example-ai">
        <summary>AI 작성 요청문 보기</summary>
        <p>{example.aiPrompt}</p>
      </details>
    </section>
  );
}
