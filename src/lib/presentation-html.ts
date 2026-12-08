import type { Doc } from "./board-types";
import { boardInk, DEFAULT_BACKGROUND } from "./board-background";
import { isItemVisible } from "./board-layers";
import { activeJourney, sceneView } from "./presentation";
import { embedUrl, SHARED_YOUTUBE_PLAYER_URL } from "./embed-url";
import { itemBounds } from "./selection-geometry";
import { presenterDocument, openPresenterPopup } from "./presenter-window";
import { installInputModality } from "./input-modality";

export type JourneyHtmlMode = "presenter" | "distribution";

const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ]!,
  );
const literal = (value: unknown) =>
  JSON.stringify(value).replace(/</g, "\\u003c");

// Keep the board's real HTML/SVG and typography without shipping the editor runtime.
function snapshotStyles() {
  const imports: string[] = [],
    rules: string[] = [];
  const read = (sheet: CSSStyleSheet) => {
    try {
      for (const rule of sheet.cssRules) {
        if (rule instanceof CSSImportRule) {
          if (rule.styleSheet) read(rule.styleSheet);
          else imports.push(rule.cssText);
        } else rules.push(rule.cssText);
      }
    } catch {
      if (sheet.href)
        imports.push(`@import url(${JSON.stringify(sheet.href)});`);
    }
  };
  for (const sheet of document.styleSheets) read(sheet);
  return [...imports, ...rules].join("\n").replace(/<\/style/gi, "<\\/style");
}

export async function createJourneyHtml(
  doc: Doc,
  source: HTMLElement,
  mode: JourneyHtmlMode = "distribution",
) {
  const journey = activeJourney(doc);
  if (!journey?.scenes.length) throw new Error("empty-journey");
  const included = new Set(
    doc.nodes
      .filter((node) => {
        if (!isItemVisible(doc, node)) return false;
        const bounds = itemBounds(node);
        return journey.scenes.some(
          (scene) =>
            bounds.x < scene.x + scene.w &&
            bounds.x + bounds.w > scene.x &&
            bounds.y < scene.y + scene.h &&
            bounds.y + bounds.h > scene.y,
        );
      })
      .map((node) => `node-${node.id}`),
  );
  const world = source.cloneNode(true) as HTMLElement;
  world.className = "world";
  world.removeAttribute("style");
  world.removeAttribute("inert");
  for (const child of [...world.children]) {
    if (child.classList.contains("board-node")) {
      if (!included.has(child.id)) child.remove();
      else {
        child.classList.remove("node-selected", "connect-source");
        if (child.querySelector("iframe")) child.removeAttribute("inert");
        else child.setAttribute("inert", "");
      }
    } else if (child.hasAttribute("data-edge-id")) {
      const edge = doc.edges.find(
        (edge) => edge.id === child.getAttribute("data-edge-id"),
      );
      if (
        !edge ||
        !included.has(`node-${edge.from}`) ||
        !included.has(`node-${edge.to}`)
      )
        child.remove();
    } else child.remove();
  }
  // Runtime focus indicators describe the editor, not the exported viewer.
  world
    .querySelectorAll(".content-control-status")
    .forEach((el) => el.remove());
  world
    .querySelectorAll(".is-interactive,.has-keyboard-focus")
    .forEach((el) => {
      el.classList.remove("is-interactive", "has-keyboard-focus");
    });
  // Do not turn an unfinished lazy render into a permanently incomplete file.
  if (world.querySelector('.loading-diagram, [role="status"]'))
    throw new Error("content-loading");
  world
    .querySelectorAll(
      ".selection-corner,.inline-editor,.rich-text-editor,.path-handles,.canvas-runtime-controls,script,object,embed,link,meta,base",
    )
    .forEach((el) => el.remove());
  for (const element of world.querySelectorAll<HTMLElement>("*")) {
    for (const attr of [...element.attributes]) {
      if (
        /^on/i.test(attr.name) ||
        ["contenteditable", "autofocus", "formaction"].includes(attr.name)
      )
        element.removeAttribute(attr.name);
      if (
        ["href", "src", "xlink:href"].includes(attr.name) &&
        /^\s*(javascript|vbscript):/i.test(attr.value)
      )
        element.removeAttribute(attr.name);
    }
    if (
      element instanceof HTMLTextAreaElement ||
      (element instanceof HTMLInputElement && element.type !== "checkbox")
    ) {
      const text = document.createElement("div");
      text.className = element.className;
      text.style.cssText = element.style.cssText;
      text.style.whiteSpace = "pre-wrap";
      text.textContent = element.value;
      element.replaceWith(text);
    } else if (
      element instanceof HTMLInputElement ||
      element instanceof HTMLButtonElement ||
      element instanceof HTMLSelectElement
    ) {
      element.disabled = true;
    } else if (element instanceof HTMLIFrameElement) {
      element.tabIndex = 0;
      element.loading = "eager";
      element.style.pointerEvents = "auto";
      // Restore saved URLs instead of retaining a development-only bridge.
      const node = doc.nodes.find(
        (node) => `node-${node.id}` === element.closest(".board-node")?.id,
      );
      const src = node?.type === "embed" ? embedUrl(node.text) : null;
      if (src) {
        element.src = src;
        const link = document.createElement("a");
        link.className = "viewer-content-link";
        link.href = src;
        const url = new URL(src);
        const youtube =
          ["youtube.com", "m.youtube.com", "youtube-nocookie.com"].includes(
            url.hostname.replace(/^www\./, ""),
          ) && /^\/embed\/[\w-]{11}\/?$/.test(url.pathname);
        if (youtube) {
          // A file:// parent has no HTTP referrer (YouTube error 153). Load
          // the published player so the inner YouTube frame has a real one.
          element.src = `${SHARED_YOUTUBE_PLAYER_URL}#${encodeURIComponent(src)}`;
          const watch = new URL("https://www.youtube.com/watch");
          watch.searchParams.set("v", url.pathname.split("/")[2]);
          if (url.searchParams.has("start"))
            watch.searchParams.set("t", url.searchParams.get("start")!);
          link.href = watch.href;
        }
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        const label = youtube
          ? "YouTube에서 열기"
          : "외부 콘텐츠 새 탭에서 열기";
        link.setAttribute("aria-label", label);
        link.dataset.tooltip = label;
        link.innerHTML =
          '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M15 3h6v6m0-6L10 14M9 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4"/></svg>';
        element.parentElement?.appendChild(link);
      }
      // Canvas code retains its existing opaque-origin script sandbox.
      if (element.hasAttribute("srcdoc"))
        element.setAttribute("sandbox", "allow-scripts");
    }
  }
  // Pasted images already use data URLs. Resolve blob images before their owning
  // page closes, and inline remote images when the server permits CORS access.
  await Promise.all(
    [...world.querySelectorAll<HTMLImageElement>("img")].map(async (img) => {
      if (!img.src || img.src.startsWith("data:")) return;
      const url = img.src;
      try {
        const response = await fetch(url, {
          signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) throw new Error("image-fetch");
        const blob = await response.blob();
        img.src = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
      } catch {
        if (url.startsWith("blob:")) throw new Error("image-fetch");
        img.src = url;
      }
    }),
  );
  const title = `${doc.title} · ${journey.title.trim() || "발표 여정"}`;
  const publicScenes = journey.scenes.map(
    ({ id, title, x, y, w, h, script }) => ({
      id,
      title,
      x,
      y,
      w,
      h,
      ...(mode === "presenter" && script ? { script } : {}),
    }),
  );
  const withPresenter =
    mode === "presenter" &&
    journey.scenes.some((scene) => scene.script?.trim());
  const inputPolicyScript = `(${installInputModality.toString()})();`;
  const presenterRuntime = withPresenter
    ? `
let presenter=null;
const presenterToken=crypto.randomUUID(),presenterOrigin=window.origin==='null'?'*':window.origin;
const openPresenterPopup=${openPresenterPopup.toString()};
const makePresenterDocument=${presenterDocument.toString().replace(/<\/script/gi, "<\\/script")};
function presenterState(){const scene=scenes[index];return {type:'whole-board-presenter-state',token:presenterToken,index,total:scenes.length,title:scene.title,script:scene.script||''};}
function syncPresenter(){if(presenter&&!presenter.closed)presenter.postMessage(presenterState(),presenterOrigin);}
function openPresenter(){
 if(presenter&&!presenter.closed){presenter.focus();return;}
 presenter=openPresenterPopup('whole-board-presenter-'+presenterToken);
 if(!presenter){document.getElementById('viewer-launch').hidden=false;return;}
 presenter.document.open();presenter.document.write(makePresenterDocument(presenterState(),${literal(inputPolicyScript)}));presenter.document.close();document.getElementById('viewer-launch').hidden=true;
}
addEventListener('message',event=>{const data=event.data;if(event.source===presenter&&event.origin===window.origin&&data?.type==='whole-board-presenter-navigate'&&data.token===presenterToken&&Number.isInteger(data.index))show(data.index);});
addEventListener('pagehide',()=>presenter?.close());
document.getElementById('viewer-launch-presenter').addEventListener('click',openPresenter);
document.getElementById('viewer-launch-only').addEventListener('click',()=>document.getElementById('viewer-launch').hidden=true);
`
    : "function syncPresenter(){}";
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title>
<style>${snapshotStyles()}</style>
<style>
html,body{margin:0;width:100%;height:100%;overflow:hidden}
#journey-viewer{position:relative;height:100dvh;font:14px system-ui,sans-serif}
#viewer-stage,#viewer-frame{position:absolute;inset:0;overflow:hidden}
#viewer-frame{isolation:isolate;color:var(--board-ink,#263a2b)}
#viewer-frame .world{position:absolute;inset:0;transform-origin:0 0}
#viewer-frame .board-node{cursor:default;pointer-events:none;outline:none}
#viewer-frame button:disabled{opacity:1}
#viewer-frame iframe,#viewer-frame .viewer-content-link{pointer-events:auto}
#viewer-frame .viewer-content-link{position:absolute;right:5px;top:5px;z-index:2;display:grid;place-items:center;width:28px;height:28px;border:1px solid #dce4d5;border-radius:6px;background:#ffffffed;color:#355344}
#viewer-frame .viewer-content-link:focus-visible{outline:2px solid #6e926e;outline-offset:3px}
#viewer-frame .viewer-content-link:is(:hover,:focus-visible)::after{content:attr(data-tooltip);position:absolute;right:0;top:calc(100% + 6px);padding:6px 9px;border-radius:6px;background:#354632;color:#fff;font:11px/1.5 system-ui,sans-serif;white-space:nowrap;pointer-events:none}
#viewer-footer{position:absolute;right:12px;bottom:18px;z-index:10;display:flex;align-items:center;gap:6px;max-width:calc(100% - 24px);padding:4px 6px;border:1px solid #dce4d5bb;border-radius:7px;background:#ffffffd1;box-shadow:0 3px 12px #36563010;color:#355344}
#viewer-footer button{position:relative;width:30px;height:30px;flex-shrink:0;padding:0;border-radius:5px;color:#587249}
#viewer-footer button:disabled{opacity:.28;cursor:default}
#viewer-footer button:focus-visible,#viewer-fullscreen:focus-visible{outline:2px solid #6e926e;outline-offset:3px}
#viewer-description{display:flex;align-items:center;gap:6px;min-width:0}
#viewer-title{font-size:12px;font-weight:550;max-width:280px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#viewer-count{font-size:11px;color:#91a480;white-space:nowrap}
#viewer-fullscreen{position:absolute;top:18px;right:14px;z-index:10;display:flex;align-items:center;justify-content:center;width:34px;height:34px;padding:0;border:1px solid #dce4d5;border-radius:8px;background:#ffffffed;color:#647367}
#viewer-fullscreen[hidden]{display:none}
#viewer-launch{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;background:#f8f9f5ed}
#viewer-launch[hidden]{display:none}
#viewer-launch button{padding:12px 16px;border:1px solid #dce4d5;border-radius:8px;background:#fff;color:#355344;font-size:14px}
#viewer-launch #viewer-launch-presenter{background:#355344;color:#fff;border-color:#355344}
#journey-viewer button[data-tooltip]:is(:hover,:focus-visible)::after{content:attr(data-tooltip);position:absolute;bottom:calc(100% + 8px);left:0;padding:7px 10px;border-radius:6px;background:#354632;color:#fff;box-shadow:0 3px 15px #31402b20;font:11px/1.5 system-ui,sans-serif;white-space:nowrap;pointer-events:none}
#journey-viewer #viewer-fullscreen:is(:hover,:focus-visible)::after{bottom:auto;top:calc(100% + 8px);left:auto;right:0}
#journey-viewer #viewer-next:is(:hover,:focus-visible)::after{left:auto;right:0}
@media(max-width:900px){#viewer-title{max-width:155px}}
</style></head><body>
<main id="journey-viewer">
<div id="viewer-stage"><div id="viewer-frame" class="canvas-snapshot">${world.outerHTML}</div></div>
<button id="viewer-fullscreen" type="button" aria-label="전체화면" data-tooltip="전체화면 (F)"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/></svg></button>
<nav id="viewer-footer" aria-label="발표 장면 이동"><button id="viewer-prev" type="button" aria-label="이전 장면" data-tooltip="이전 장면 (←)"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg></button><div id="viewer-description" aria-live="polite"><span id="viewer-count"></span><strong id="viewer-title"></strong></div><button id="viewer-next" type="button" aria-label="다음 장면" data-tooltip="다음 장면 (→ · Space)"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button></nav>
${withPresenter ? '<div id="viewer-launch" hidden><button id="viewer-launch-presenter" type="button">스크립트 창과 함께 시작</button><button id="viewer-launch-only" type="button">발표만 시작</button></div>' : ""}
</main>
<script>
"use strict";
${inputPolicyScript}
const scenes=${literal(publicScenes)}, background=${literal(doc.background || DEFAULT_BACKGROUND)};
const stage=document.getElementById('viewer-stage'),frame=document.getElementById('viewer-frame'),world=frame.querySelector('.world'),prev=document.getElementById('viewer-prev'),next=document.getElementById('viewer-next'),full=document.getElementById('viewer-fullscreen');
const camera=${sceneView.toString()};
let index=0,initialized=false;
${presenterRuntime}
function show(value,animate=true){
 index=Math.max(0,Math.min(scenes.length-1,value));
 const scene=scenes[index],view=camera(scene,{w:stage.clientWidth,h:stage.clientHeight}),zoom=view.zoom,step=background.spacing*zoom*(zoom<0.45?4:zoom<0.75?2:1);
 world.style.transition=initialized&&animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'transform 0.45s cubic-bezier(0.25,0.75,0.25,1)':'none';
 world.style.transform='translate('+view.x+'px,'+view.y+'px) scale('+zoom+')';
 frame.style.backgroundColor=background.color;
 frame.style.setProperty('--board-ink',${literal(boardInk((doc.background || DEFAULT_BACKGROUND).color))});
 frame.style.backgroundImage=background.pattern==='dots'?'radial-gradient(circle,'+background.patternColor+' 0.75px,transparent 0.85px)':background.pattern==='grid'?'linear-gradient(to right,'+background.patternColor+' 1px,transparent 1px),linear-gradient(to bottom,'+background.patternColor+' 1px,transparent 1px)':background.pattern==='lines'?'linear-gradient(to bottom,'+background.patternColor+' 1px,transparent 1px)':'none';
 frame.style.backgroundSize=step+'px '+step+'px';frame.style.backgroundPosition=view.x+'px '+view.y+'px';
 document.getElementById('viewer-title').textContent=scene.title||'장면 '+(index+1);
 document.getElementById('viewer-count').textContent=(index+1)+' / '+scenes.length;
 prev.disabled=index===0;next.disabled=index===scenes.length-1;initialized=true;syncPresenter();
}
async function fullscreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{full.disabled=true;full.dataset.tooltip='전체화면을 지원하지 않습니다';}}
prev.addEventListener('click',()=>show(index-1));next.addEventListener('click',()=>show(index+1));full.addEventListener('click',fullscreen);
document.addEventListener('fullscreenchange',()=>{const label=document.fullscreenElement?'전체화면 종료':'전체화면';full.setAttribute('aria-label',label);full.dataset.tooltip=label+' (F)';});
if(!document.fullscreenEnabled)full.hidden=true;
document.addEventListener('keydown',event=>{
 if(event.altKey||event.ctrlKey||event.metaKey||event.target.closest('input,textarea,select,[contenteditable]')||event.target.closest('button,a')&&[' ','Enter'].includes(event.key))return;
 if(['ArrowRight','ArrowDown','PageDown','ArrowLeft','ArrowUp','PageUp',' ','Home','End','f','F'].includes(event.key))event.preventDefault();
 if(['ArrowRight','ArrowDown','PageDown'].includes(event.key)||event.key===' '&&!event.shiftKey)show(index+1);
 else if(['ArrowLeft','ArrowUp','PageUp'].includes(event.key)||event.key===' '&&event.shiftKey)show(index-1);
 else if(event.key==='Home')show(0);else if(event.key==='End')show(scenes.length-1);else if(event.key.toLowerCase()==='f')void fullscreen();
});
new ResizeObserver(()=>show(index,false)).observe(stage);show(0,false);
${withPresenter ? "openPresenter();" : ""}
</script></body></html>`;
}
