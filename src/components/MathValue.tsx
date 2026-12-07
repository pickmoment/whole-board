import type { WorksheetValue } from "../lib/math-worksheet-evaluation";
import { MathNotation } from "./MathNotation";
export function MathValue({
  value,
  prefix = "",
}: {
  value: WorksheetValue;
  prefix?: string;
}) {
  if (value.error)
    return <span className="worksheet-error">{value.error}</span>;
  return value.notation ? (
    <span className="math-value-notation">
      {prefix}
      <MathNotation expression={value.notation} />
    </span>
  ) : (
    <>
      {prefix}
      {value.value}
    </>
  );
}
