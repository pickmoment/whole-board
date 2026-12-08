// Keep this standalone: exported HTML embeds the function source.
export function openPresenterPopup(name: string) {
  const width = Math.min(620, Math.max(240, screen.availWidth - 80));
  const height = Math.min(760, Math.max(320, screen.availHeight - 100));
  const popup = window.open(
    "",
    name,
    `popup=yes,fullscreen=no,width=${width},height=${height},resizable=yes,scrollbars=yes`,
  );
  // Resize only the notes window; the audience retains its fullscreen state.
  if (popup) {
    try {
      popup.resizeTo(width, height);
    } catch {
      // Some browsers only honor the window.open geometry.
    }
  }
  return popup;
}

export type PresenterState = {
  type: "whole-board-presenter-state";
  token: string;
  index: number;
  total: number;
  title: string;
  script: string;
};

export function presenterDocument(
  initial: PresenterState,
  inputPolicyScript = "",
) {
  const data = JSON.stringify(initial).replace(/</g, "\\u003c");
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>발표자 보기</title><style>
*{box-sizing:border-box}html,body{margin:0;height:100%;overflow:hidden;background:#fbfcf8;color:#304438;font:16px/1.8 system-ui,sans-serif}body{display:flex;flex-direction:column;padding:24px;gap:18px}header{display:flex;align-items:center;gap:16px;border-bottom:1px solid #dce4d5;padding-bottom:16px}h1{font-size:20px;line-height:1.5;margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#count{margin-left:auto;white-space:nowrap;color:#73836b;font-size:13px}#script{min-height:0;flex:1;overflow-y:auto;white-space:pre-wrap;overflow-wrap:anywhere;font-size:20px;line-height:1.9;padding-right:8px}#script[data-empty="true"]{font-size:16px;color:#85917d}footer{display:flex;justify-content:space-between;border-top:1px solid #dce4d5;padding-top:14px}button{position:relative;width:38px;height:36px;display:grid;place-items:center;padding:0;border:1px solid #dce4d5;border-radius:8px;background:#fff;color:#587249;cursor:pointer}button:disabled{opacity:.3;cursor:default}button:hover{background:#edf3e7}button:focus-visible,#script:focus-visible{outline:2px solid #6e926e;outline-offset:3px}button:is(:hover,:focus-visible)::after{content:attr(data-tooltip);position:absolute;bottom:calc(100% + 8px);left:0;padding:6px 9px;border-radius:6px;background:#354632;color:#fff;white-space:nowrap;font-size:11px;pointer-events:none}#next:is(:hover,:focus-visible)::after{left:auto;right:0}@media(max-width:480px){body{padding:16px}#script{font-size:18px}}
</style></head><body><header><h1 id="title"></h1><span id="count"></span></header><main id="script" tabindex="0" aria-label="현재 장면 발표 스크립트"></main><footer><button id="prev" aria-label="이전 장면" data-tooltip="이전 장면 (←)"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg></button><button id="next" aria-label="다음 장면" data-tooltip="다음 장면 (→)"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button></footer><script>
"use strict";
${inputPolicyScript}
let state=${data};
const script=document.getElementById('script'),prev=document.getElementById('prev'),next=document.getElementById('next');
const origin=window.origin==='null'?'*':window.origin;
function render(value){const changed=value.index!==state.index;state=value;document.getElementById('title').textContent=value.title||'장면 '+(value.index+1);document.getElementById('count').textContent=(value.index+1)+' / '+value.total;script.textContent=value.script.trim()?value.script:'스크립트 없음';script.dataset.empty=String(!value.script.trim());if(changed)script.scrollTop=0;prev.disabled=value.index===0;next.disabled=value.index>=value.total-1;}
function move(delta){if(opener&&!opener.closed)opener.postMessage({type:'whole-board-presenter-navigate',token:state.token,index:state.index+delta},origin);}
addEventListener('message',event=>{if(event.source!==opener||origin!=='*'&&event.origin!==origin)return;const value=event.data;if(value?.type==='whole-board-presenter-state'&&value.token===state.token&&typeof value.script==='string')render(value);});
prev.addEventListener('click',()=>move(-1));next.addEventListener('click',()=>move(1));
addEventListener('keydown',event=>{if(event.altKey||event.ctrlKey||event.metaKey)return;if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();move(event.key==='ArrowLeft'?-1:1);}else if(event.key==='Escape')close();});
render(state);
</script></body></html>`;
}
