const MAX_BYTES = 10_000_000;
const MAX_URL = 1_000_000;
function codec(
  operation: "compress" | "decompress",
  bytes: Uint8Array,
): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(
      new URL("./share-codec.worker.ts", import.meta.url),
      { type: "module" },
    );
    const timer = setTimeout(() => {
      worker.terminate();
      reject(Error("share-timeout"));
    }, 60_000);
    const finish = () => {
      clearTimeout(timer);
      worker.terminate();
    };
    worker.onmessage = ({ data }) => {
      finish();
      if (data.error) reject(Error(data.error));
      else resolve(data.bytes);
    };
    worker.onerror = () => {
      finish();
      reject(Error("share-codec-failed"));
    };
    worker.postMessage({ operation, bytes });
  });
}
function base64Url(bytes: Uint8Array) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}
function table(rows: Record<string, unknown>[]) {
  const keys = [...new Set(rows.flatMap(Object.keys))];
  return [keys, rows.map((row) => keys.map((key) => row[key] ?? null))];
}
function untabulate(keys: string[], rows: unknown[][]) {
  if (
    !Array.isArray(keys) ||
    !keys.every((k) => typeof k === "string") ||
    !Array.isArray(rows)
  )
    throw Error("invalid-link");
  return rows.map((row) => {
    if (!Array.isArray(row) || row.length !== keys.length)
      throw Error("invalid-link");
    return Object.fromEntries(
      keys.flatMap((key, i) => (row[i] === null ? [] : [[key, row[i]]])),
    );
  });
}
export async function createShareUrl(doc: unknown, base = location.href) {
  const original = JSON.stringify(doc);
  if (new TextEncoder().encode(original).length > MAX_BYTES)
    throw Error("too-large");
  let value: unknown = [0, doc];
  if (
    doc &&
    typeof doc === "object" &&
    "nodes" in doc &&
    "edges" in doc &&
    Array.isArray(doc.nodes) &&
    Array.isArray(doc.edges)
  ) {
    const { nodes, edges, ...meta } = doc;
    const compact = [1, meta, ...table(nodes), ...table(edges)];
    // Compression removes repeated keys too, but compact rows help numeric geometry.
    if (JSON.stringify(compact).length < JSON.stringify(value).length)
      value = compact;
  }
  const bytes = await codec(
    "compress",
    new TextEncoder().encode(JSON.stringify(value)),
  );
  const url = new URL(base);
  const fragment = new URLSearchParams(url.hash.slice(1));
  fragment.set("board", `b1.${base64Url(bytes)}`);
  url.hash = fragment.toString();
  if (url.href.length > MAX_URL) throw Error("too-large");
  return url.href;
}
export async function readShareHash(hash: string): Promise<unknown> {
  if (hash.length > MAX_URL) throw Error("too-large");
  const fragment = new URLSearchParams(
    hash.startsWith("#") ? hash.slice(1) : hash,
  );
  if (fragment.getAll("board").length !== 1) throw Error("invalid-link");
  const match = /^b1\.([A-Za-z0-9_-]+)$/.exec(fragment.get("board") || "");
  if (!match) throw Error("invalid-link");
  const binary = atob(match[1].replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = await codec(
    "decompress",
    Uint8Array.from(binary, (c) => c.charCodeAt(0)),
  );
  const value = JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(bytes),
  );
  if (!Array.isArray(value)) throw Error("invalid-link");
  if (value[0] === 0) return value[1];
  if (value[0] !== 1 || !value[1] || typeof value[1] !== "object")
    throw Error("invalid-link");
  return {
    ...value[1],
    nodes: untabulate(value[2], value[3]),
    edges: untabulate(value[4], value[5]),
  };
}
