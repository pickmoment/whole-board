import type { Doc } from "../lib/board-types";
import { mermaidDefault } from "../lib/board-templates";
import { CodeItemEditor } from "./DeferredContent";
import { MathEditor } from "./MathEditor";
import { MermaidView } from "./MermaidView";

type Props = {
  kind: "math" | "mermaid";
  doc: Doc;
  onClose: () => void;
  onAdd: (type: "math" | "graph" | "mermaid", text: string) => void;
};

export function NewItemDialog({ kind, doc, onClose, onAdd }: Props) {
  if (kind === "mermaid")
    return (
      <CodeItemEditor
        kind="mermaid"
        creating
        code={mermaidDefault}
        examples={[
          { label: "플로차트", code: mermaidDefault },
          {
            label: "시퀀스",
            code: "sequenceDiagram\n  사용자->>앱: 아이디어 기록\n  앱->>사용자: 저장 완료",
          },
          {
            label: "마인드맵",
            code: "mindmap\n  root((새로운 생각))\n    발견\n      관찰\n      질문\n    연결\n    실행",
          },
        ]}
        onClose={onClose}
        onApply={(code) => onAdd("mermaid", code)}
        renderPreview={(code) => (
          <MermaidView source={code} font={doc.font} fontSize={doc.fontSize} />
        )}
      />
    );
  return <MathEditor onClose={onClose} onApply={onAdd} />;
}
