export function TemplatePreview({ id }: { id: string }) {
  return (
    <div className={"template-drawing drawing-" + id}>
      {id === "welcome" ? (
        <svg
          viewBox="0 0 180 100"
          width="100%"
          height="100%"
          aria-hidden="true"
        >
          <rect x="12" y="10" width="94" height="39" rx="5" fill="#d7e5ce" />
          <path
            d="M23 24h61M23 33h43"
            stroke="#7e9674"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <rect x="120" y="13" width="45" height="36" rx="4" fill="#f1df99" />
          <path d="M19 70h141" stroke="#9eaf95" strokeWidth="2" />
          {[12, 69, 126].map((x, index) => (
            <rect
              key={x}
              x={x}
              y="60"
              width="42"
              height="27"
              rx="4"
              fill={["#fff", "#e2dced", "#f2d7c2"][index]}
              stroke="#c0cdb7"
            />
          ))}
        </svg>
      ) : id === "brainstorm" ? (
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
