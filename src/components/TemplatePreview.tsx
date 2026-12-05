export function TemplatePreview({ id }: { id: string }) {
  return (
    <div className={"template-drawing drawing-" + id}>
      {id === "brainstorm" ? (
        <>
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
        </>
      ) : id === "mindmap" ? (
        <>
          <svg viewBox="0 0 180 100">
            <path
              d="M90 50L30 20M90 50L150 20M90 50L30 80M90 50L150 80"
              fill="none"
              stroke="#b0a5c6"
            />
          </svg>
          <i />
          <i />
          <i />
          <i />
          <i />
        </>
      ) : id === "kanban" ? (
        <>
          <div>
            <b />
            <i />
            <i />
          </div>
          <div>
            <b />
            <i />
          </div>
          <div>
            <b />
            <i />
            <i />
          </div>
        </>
      ) : id === "swot" ? (
        <>
          <i>S</i>
          <i>W</i>
          <i>O</i>
          <i>T</i>
        </>
      ) : id === "journey" ? (
        <>
          <svg viewBox="0 0 180 100">
            <path d="M15 40H165" stroke="#9fbbca" />
          </svg>
          <i />
          <i />
          <i />
          <i />
          <i />
        </>
      ) : (
        <>
          <span>ƒ(x) = sin(x)</span>
          <svg viewBox="0 0 180 70">
            <path d="M0 35H180M90 0V70" stroke="#d2cbbb" />
            <path
              d="M0 35Q22 -5 45 35T90 35T135 35T180 35"
              fill="none"
              stroke="#83917a"
              strokeWidth="2"
            />
          </svg>
        </>
      )}
    </div>
  );
}
