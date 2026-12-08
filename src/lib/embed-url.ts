// Local HTML has no HTTP Referer. The published player supplies its own
// HTTPS origin to YouTube without depending on the exporter's dev server.
export const SHARED_YOUTUBE_PLAYER_URL =
  "https://pickmoment.github.io/whole-board/embed-player.html";

/** Extract a web URL from a URL or iframe snippet; normalize YouTube players. */
export function embedUrl(input: string): string | null {
  try {
    let source = input.trim();
    if (source.startsWith("<")) {
      const document = new DOMParser().parseFromString(source, "text/html");
      source =
        document.querySelector("iframe")?.getAttribute("src")?.trim() || "";
    }
    const url = new URL(source);
    if (
      !["https:", "http:"].includes(url.protocol) ||
      url.username ||
      url.password
    )
      return null;
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (
      [
        "youtube.com",
        "m.youtube.com",
        "youtu.be",
        "youtube-nocookie.com",
      ].includes(host)
    ) {
      const parts = url.pathname.split("/").filter(Boolean);
      const id =
        host === "youtu.be"
          ? parts[0]
          : parts[0] === "watch"
            ? url.searchParams.get("v")
            : ["embed", "shorts", "live"].includes(parts[0])
              ? parts[1]
              : null;
      if (!id || !/^[\w-]{11}$/.test(id)) return null;
      // A supplied player URL already contains the provider's embed settings.
      // Keep its host and query intact instead of switching player domains.
      if (parts[0] === "embed" && host !== "youtu.be") return url.href;
      const player = new URL("https://www.youtube-nocookie.com/embed/" + id);
      const time = url.searchParams.get("start") || url.searchParams.get("t");
      if (time) {
        const match = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(time);
        if (match) {
          const seconds =
            Number(match[1] || 0) * 3600 +
            Number(match[2] || 0) * 60 +
            Number(match[3] || 0);
          if (seconds > 0) player.searchParams.set("start", String(seconds));
        }
      }
      return player.href;
    }
    return url.href;
  } catch {
    return null;
  }
}

/** YouTube rejects some numeric loopback referrers; keep board storage in place. */
export function embedFrameUrl(src: string, pageUrl: string): string {
  const page = new URL(pageUrl);
  const player = new URL(src);
  if (
    ["127.0.0.1", "[::1]"].includes(page.hostname) &&
    ["http:", "https:"].includes(page.protocol) &&
    player.protocol === "https:" &&
    [
      "youtube.com",
      "www.youtube.com",
      "m.youtube.com",
      "www.youtube-nocookie.com",
      "youtube-nocookie.com",
    ].includes(player.hostname) &&
    /^\/embed\/[\w-]{11}\/?$/.test(player.pathname)
  ) {
    const bridge = new URL("embed-player.html", page);
    bridge.hostname = "localhost";
    bridge.hash = encodeURIComponent(src);
    return bridge.href;
  }
  return src;
}
