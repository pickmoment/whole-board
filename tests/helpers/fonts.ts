import type { Locator } from "@playwright/test";

/** Measure only after the rendered text's stylesheet, glyphs and layout settle. */
export async function waitForTextFonts(target: Locator) {
  await target.waitFor({ state: "visible" });
  await target.evaluate(async (element) => {
    await Promise.all(
      [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')]
        .filter((link) => !link.sheet)
        .map(
          (link) =>
            new Promise<void>((resolve) => {
              const finish = () => {
                link.removeEventListener("load", finish);
                link.removeEventListener("error", finish);
                resolve();
              };
              link.addEventListener("load", finish);
              link.addEventListener("error", finish);
              if (link.sheet) finish();
            }),
        ),
    );
    const style = getComputedStyle(element);
    await document.fonts
      .load(
        `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`,
        element.textContent || " ",
      )
      .catch(() => {});
    await document.fonts.ready;
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
  });
}
