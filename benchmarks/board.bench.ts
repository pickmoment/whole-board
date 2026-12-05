import { expect, test, type CDPSession, type Page } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import os from "node:os";
import type { Doc } from "../src/lib/board-types";

type Phase = "drag" | "pan" | "zoom";
type Measurements = Record<Phase, number[]>;
type BenchmarkState = {
  phase: Phase | null;
  samples: Measurements;
  pending: { phase: Phase; start: number } | null;
};
declare global {
  interface Window {
    boardBenchmark: BenchmarkState;
  }
}
const label = process.env.BENCHMARK_LABEL || "local";
if (!/^[a-z0-9-]+$/.test(label))
  throw Error(
    "BENCHMARK_LABEL must contain lowercase letters, digits or hyphens.",
  );
const repeats = Number(process.env.BENCHMARK_REPEATS || 3);
if (!Number.isInteger(repeats) || repeats < 1 || repeats > 10)
  throw Error("BENCHMARK_REPEATS must be between 1 and 10.");

function fixture(count: number): Doc {
  return {
    title: `Benchmark ${count}`,
    nodes: Array.from({ length: count }, (_, i) => ({
      id: `bench-${i}`,
      type: "rect",
      x: 60 + (i % 40) * 200,
      y: 120 + Math.floor(i / 40) * 110,
      w: 160,
      h: 80,
      text: `Item ${i}. ${"Board performance sample. ".repeat(10)}`,
      color: "#e1ebdd",
      fontSize: 14,
    })),
    edges: Array.from({ length: Math.floor(count / 4) }, (_, i) => ({
      id: `edge-${i}`,
      from: `bench-${i * 4}`,
      to: `bench-${i * 4 + 1}`,
      color: "#355344",
    })),
  };
}
async function painted(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}
async function heap(cdp: CDPSession) {
  await cdp.send("HeapProfiler.collectGarbage");
  const result = await cdp.send("Runtime.getHeapUsage");
  return {
    jsBytes: result.usedSize,
    embedderBytes: result.embedderHeapUsedSize,
    backingStorageBytes: result.backingStorageSize,
  };
}
const summary = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return {
    samples: values.length,
    medianMs: sorted[Math.floor(sorted.length / 2)],
    p95Ms: sorted[Math.ceil(sorted.length * 0.95) - 1],
    valuesMs: values,
  };
};

for (const count of [1000, 2000])
  for (let run = 1; run <= repeats; run++) {
    test(`${count} items, run ${run}`, async ({ page, browser }, testInfo) => {
      // Eliminate CDN/network variability. This measures simple native board items
      // with system fallback fonts, without executing user Canvas/embed content.
      await page.route(/https?:\/\//, (route) =>
        route.request().url().startsWith("http://127.0.0.1:5193")
          ? route.continue()
          : route.abort(),
      );
      const doc = fixture(count);
      await page.addInitScript(
        (doc) =>
          localStorage.setItem(
            "whole-board-workspace",
            JSON.stringify({
              activeId: "benchmark",
              boards: [{ id: "benchmark", doc, view: { x: 0, y: 0, zoom: 1 } }],
            }),
          ),
        doc,
      );
      const started = performance.now();
      await page.goto("/", { waitUntil: "domcontentloaded" });
      await expect(page.locator(".world > .board-node")).toHaveCount(count, {
        timeout: 60_000,
      });
      await painted(page);
      const initialRenderMs = performance.now() - started;
      const cdp = await page.context().newCDPSession(page);
      const initialHeap = await heap(cdp);
      const domNodes = await page.locator("*").count();
      await page.evaluate(() => {
        const state = {
          phase: null as Phase | null,
          samples: { drag: [], pan: [], zoom: [] } as Measurements,
          pending: null as { phase: Phase; start: number } | null,
        };
        Object.assign(window, { boardBenchmark: state });
        const world = document.querySelector(".world")!;
        const measure = (event: Event) => {
          const phase = state.phase;
          if (!phase || (phase === "drag" && !(event as PointerEvent).buttons))
            return;
          state.pending = { phase, start: performance.now() };
        };
        // Concurrent React rendering can commit after a queued animation frame.
        // Wait for the actual item/camera update before timing its next frame.
        const observer = new MutationObserver((records) => {
          const pending = state.pending;
          if (!pending) return;
          const changed = records.some((record) =>
            pending.phase === "drag"
              ? (record.target as Element).id === "node-bench-0"
              : record.target === world,
          );
          if (!changed) return;
          state.pending = null;
          requestAnimationFrame(() =>
            state.samples[pending.phase].push(
              performance.now() - pending.start,
            ),
          );
        });
        observer.observe(world, {
          attributes: true,
          attributeFilter: ["style"],
          subtree: true,
        });
        document
          .querySelector(".canvas")!
          .addEventListener("pointermove", measure, true);
        document
          .querySelector(".canvas")!
          .addEventListener("wheel", measure, true);
      });
      const phase = (value: Phase | null) =>
        page.evaluate((value) => {
          window.boardBenchmark.phase = value;
        }, value);
      const waitSample = (phase: Phase, expected: number) =>
        page.waitForFunction(
          ({ phase, expected }) =>
            window.boardBenchmark.samples[phase].length >= expected,
          { phase, expected },
        );
      const node = page.locator("#node-bench-0");
      const box = (await node.boundingBox())!;
      await phase("drag");
      await page.mouse.move(box.x + 25, box.y + 20);
      await page.mouse.down();
      for (let i = 1; i <= 12; i++) {
        await page.mouse.move(box.x + 25 + i * 5, box.y + 20 + i * 2);
        await waitSample("drag", i);
      }
      await page.mouse.up();
      const canvas = (await page.locator(".canvas").boundingBox())!;
      await phase(null);
      await page.mouse.move(
        canvas.x + canvas.width * 0.6,
        canvas.y + canvas.height * 0.7,
      );
      await phase("pan");
      for (let i = 1; i <= 12; i++) {
        await page.mouse.wheel(8, 6);
        await waitSample("pan", i);
      }
      await phase("zoom");
      await page.keyboard.down("Control");
      for (let i = 1; i <= 12; i++) {
        await page.mouse.wheel(0, i % 2 ? -8 : 8);
        await waitSample("zoom", i);
      }
      await page.keyboard.up("Control");
      await phase(null);
      await painted(page);
      const beforeHistory = await heap(cdp);
      const title = page.getByRole("textbox", {
        name: "보드 이름",
        exact: true,
      });
      const historyStarted = performance.now();
      for (let i = 1; i <= 50; i++) {
        await title.fill(`Benchmark ${count} edit ${i}`);
        await title.blur();
      }
      await painted(page);
      const historyEditsMs = performance.now() - historyStarted;
      const afterHistory = await heap(cdp);
      const timings: Measurements = await page.evaluate(
        () => window.boardBenchmark.samples,
      );
      const result = {
        label,
        count,
        run,
        timestamp: new Date().toISOString(),
        environment: {
          platform: process.platform,
          architecture: process.arch,
          cpu: os.cpus()[0]?.model,
          logicalCpus: os.cpus().length,
          memoryBytes: os.totalmem(),
          node: process.version,
          browser: browser.version(),
          viewport: { width: 1440, height: 1000 },
          build: "production",
          fontNetwork: "blocked",
        },
        fixture: {
          nodes: count,
          edges: doc.edges.length,
          documentBytes: Buffer.byteLength(JSON.stringify(doc)),
          historyEdits: 50,
        },
        initialRenderMs,
        domNodes,
        drag: summary(timings.drag),
        pan: summary(timings.pan),
        zoom: summary(timings.zoom),
        heap: {
          initial: initialHeap,
          beforeHistory,
          afterHistory,
          historyGrowthBytes: afterHistory.jsBytes - beforeHistory.jsBytes,
        },
        historyEditsMs,
      };
      await mkdir("reports/performance", { recursive: true });
      const json = JSON.stringify(result, null, 2) + "\n";
      await writeFile(
        `reports/performance/${label}-${count}-${run}.json`,
        json,
      );
      await testInfo.attach("measurements", {
        body: json,
        contentType: "application/json",
      });
      console.log(
        JSON.stringify({
          count,
          run,
          dragP95: result.drag.p95Ms,
          panP95: result.pan.p95Ms,
          zoomP95: result.zoom.p95Ms,
          historyGrowthMiB: result.heap.historyGrowthBytes / 1048576,
        }),
      );
      await cdp.detach();
    });
  }
