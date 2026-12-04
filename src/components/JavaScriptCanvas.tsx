import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Hand, Keyboard, MousePointer2, RotateCw } from "lucide-react";
export const CANVAS_EXAMPLE = `// draw: 정적 그림 · animate: 애니메이션 (t는 초)
animate((ctx, width, height, t) => {
  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = '#638552';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= width; x++) {
    const y = height / 2 + Math.sin(x / 35 - t * 2) * height * .23;
    x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.stroke();
});`;
export function canvasDocument(code: string, token: string) {
  const literal = JSON.stringify(code).replace(/</g, "\\u003c");
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; form-action 'none'; base-uri 'none'"><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:transparent;font-family:sans-serif}canvas{display:block;width:100%;height:100%;touch-action:none}</style></head><body><canvas id="surface" tabindex="0"></canvas><script>
  const token=${JSON.stringify(token)}, canvas=document.getElementById('surface'), ctx=canvas.getContext('2d');
  let width=0,height=0,paint=null,animated=false,started=false;
  const reportFocus=()=>parent.postMessage({type:'whole-board-canvas-focus',token},'*');
  addEventListener('focus',reportFocus,true);addEventListener('blur',reportFocus,true);addEventListener('pointerdown',reportFocus,true);
  const report=e=>parent.postMessage({type:'whole-board-canvas-error',token,message:String(e?.message||e).slice(0,1000)},'*');
  const invoke=t=>{if(!paint)return;ctx.save();try{paint(ctx,width,height,t);}catch(e){paint=null;report(e);}finally{ctx.restore();}};
  function draw(fn){paint=fn;animated=false;invoke(0);}
  function animate(fn){paint=fn;animated=true;}
  function start(){
    if(started||width<=0||height<=0)return;
    started=true;
    try{new Function('canvas','ctx','width','height','draw','animate',${literal})(canvas,ctx,width,height,draw,animate);}catch(e){report(e);}
  }
  function resize(){
    const w=innerWidth,h=innerHeight,dpr=Math.min(devicePixelRatio||1,2);
    if(w<=0||h<=0)return;
    const pixelW=Math.max(1,Math.round(w*dpr)),pixelH=Math.max(1,Math.round(h*dpr));
    if(w===width&&h===height&&canvas.width===pixelW&&canvas.height===pixelH){start();return;}
    let snapshot=null;
    if(started&&!paint&&canvas.width&&canvas.height){snapshot=document.createElement('canvas');snapshot.width=canvas.width;snapshot.height=canvas.height;snapshot.getContext('2d').drawImage(canvas,0,0);}
    width=w;height=h;
    canvas.width=pixelW;canvas.height=pixelH;ctx.setTransform(dpr,0,0,dpr,0,0);
    if(!started)start();
    else if(paint)invoke(performance.now()/1000);
    else if(snapshot)ctx.drawImage(snapshot,0,0,snapshot.width,snapshot.height,0,0,width,height);
  }
  addEventListener('resize',resize);addEventListener('error',e=>report(e.error||e.message));addEventListener('unhandledrejection',e=>report(e.reason));
  resize();
  function tick(t){if(!started)resize();if(animated)invoke(t/1000);requestAnimationFrame(tick);}requestAnimationFrame(tick);
  </script></body></html>`;
}
export const JavaScriptCanvas = memo(function JavaScriptCanvas({
  code,
}: {
  code: string;
}) {
  const frame = useRef<HTMLIFrameElement>(null),
    token = useRef(crypto.randomUUID());
  const [interactive, setInteractive] = useState(false),
    [focused, setFocused] = useState(false),
    [error, setError] = useState(""),
    [revision, setRevision] = useState(0);
  const source = useMemo(() => canvasDocument(code, token.current), [code]);
  useEffect(() => {
    setError("");
    const receive = (event: MessageEvent) => {
      if (
        event.source !== frame.current?.contentWindow ||
        event.data?.token !== token.current
      )
        return;
      if (
        event.data.type === "whole-board-canvas-error" &&
        typeof event.data.message === "string"
      )
        setError(event.data.message);
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [source, revision]);
  useEffect(() => {
    let pending = 0;
    const sync = () =>
      setFocused(
        interactive &&
          document.hasFocus() &&
          document.activeElement === frame.current,
      );
    const schedule = () => {
      clearTimeout(pending);
      pending = window.setTimeout(sync, 0);
    };
    const receive = (event: MessageEvent) => {
      if (
        event.source === frame.current?.contentWindow &&
        event.data?.token === token.current &&
        event.data?.type === "whole-board-canvas-focus"
      )
        schedule();
    };
    sync();
    window.addEventListener("message", receive);
    window.addEventListener("focus", schedule);
    window.addEventListener("blur", schedule);
    document.addEventListener("focusin", schedule, true);
    document.addEventListener("focusout", schedule, true);
    document.addEventListener("pointerdown", schedule, true);
    return () => {
      clearTimeout(pending);
      window.removeEventListener("message", receive);
      window.removeEventListener("focus", schedule);
      window.removeEventListener("blur", schedule);
      document.removeEventListener("focusin", schedule, true);
      document.removeEventListener("focusout", schedule, true);
      document.removeEventListener("pointerdown", schedule, true);
    };
  }, [interactive, source, revision]);
  return (
    <div
      className={
        "javascript-canvas-content" +
        (interactive ? " is-interactive" : "") +
        (interactive && focused ? " has-keyboard-focus" : "")
      }
    >
      <div className="javascript-canvas-surface">
        <iframe
          key={revision}
          ref={frame}
          title="JavaScript Canvas"
          tabIndex={interactive ? 0 : -1}
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          srcDoc={source}
          style={{ pointerEvents: interactive ? "auto" : "none" }}
        />
        {error && (
          <div className="canvas-code-error" role="status">
            {error}
          </div>
        )}
      </div>
      <div
        className="canvas-runtime-controls"
        role="group"
        aria-label="Canvas 실행 도구"
        onPointerDown={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
      >
        {interactive && focused && (
          <span
            className="canvas-keyboard-status"
            role="status"
            aria-label="키보드 입력 중"
            title="키보드 입력 중"
          >
            <Keyboard size={13} aria-hidden="true" />
          </span>
        )}
        <button
          title={interactive ? "선택 모드로 돌아가기" : "Canvas 조작 모드"}
          aria-label={interactive ? "Canvas 선택 모드" : "Canvas 조작 모드"}
          aria-pressed={interactive}
          onClick={() => setInteractive(!interactive)}
        >
          {interactive ? <MousePointer2 size={13} /> : <Hand size={13} />}
        </button>
        <button
          aria-label="Canvas 다시 실행"
          title="다시 실행"
          onClick={() => setRevision((r) => r + 1)}
        >
          <RotateCw size={13} />
        </button>
      </div>
    </div>
  );
});
