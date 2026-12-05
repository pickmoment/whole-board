import { readFile, readdir, writeFile } from "node:fs/promises";

const [beforeLabel = "baseline", afterLabel = "optimized"] =
  process.argv.slice(2);
for (const label of [beforeLabel, afterLabel]) {
  if (!/^[a-z0-9-]+$/.test(label))
    throw Error("Labels must contain lowercase letters, digits or hyphens.");
}
const directory = new URL("../reports/performance/", import.meta.url);
const names = await readdir(directory);
async function load(label) {
  const files = names.filter(
    (name) => name.startsWith(label + "-") && name.endsWith(".json"),
  );
  if (!files.length)
    throw Error(`No measurements for ${label}. Run npm run benchmark first.`);
  return Promise.all(
    files.map(async (name) =>
      JSON.parse(await readFile(new URL(name, directory), "utf8")),
    ),
  );
}
const before = await load(beforeLabel),
  after = await load(afterLabel);
const percentile = (values, fraction) =>
  [...values].sort((a, b) => a - b)[Math.ceil(values.length * fraction) - 1];
const median = (values) => percentile(values, 0.5);
const number = (value) => value.toFixed(1);
const reduction = (before, after) =>
  `${((1 - after / before) * 100).toFixed(1)}%`;
const envKey = (row) => JSON.stringify(row.environment);
const environments = new Set([...before, ...after].map(envKey));
if (environments.size !== 1)
  throw Error(
    "Before/after environments differ; compare runs on the same machine and browser.",
  );
const counts = [...new Set(before.map((row) => row.count))].sort(
  (a, b) => a - b,
);
if (
  JSON.stringify(counts) !==
  JSON.stringify(
    [...new Set(after.map((row) => row.count))].sort((a, b) => a - b),
  )
)
  throw Error("Before/after item counts differ.");
const repeatCount = before.filter((row) => row.count === counts[0]).length;
const koreanTime = (value) =>
  new Date(value).toLocaleString("sv-SE", {
    timeZone: "Asia/Seoul",
    hour12: false,
  });
const lines = [
  "# 대형 보드 성능 측정",
  "",
  "React 프로덕션 빌드에서 같은 데이터와 브라우저로 변경 전후를 비교했습니다. 측정 원본 JSON은 이 문서와 같은 폴더에 있습니다.",
  "",
  `- 측정 시각(한국시간): ${koreanTime(before[0].timestamp)} ~ ${koreanTime(after.at(-1).timestamp)}`,
  `- 환경: ${before[0].environment.cpu}, ${before[0].environment.platform}/${before[0].environment.architecture}, Chromium ${before[0].environment.browser}, Node ${before[0].environment.node}`,
  `- 화면: 1440×1000, 확대율 100%에서 시작. 각 경우 ${repeatCount}회 반복, 조작별 12개 표본을 사용합니다.`,
  "- 데이터: 기본 사각형 1,000/2,000개, 각 항목 약 260자, 연결선은 요소 수의 1/4. 화면 밖 항목도 모두 DOM에 유지합니다.",
  "- 외부 글꼴 요청을 막고 시스템 대체 글꼴로 측정합니다. Canvas·임베드·Mermaid처럼 별도 실행 비용이 있는 콘텐츠는 포함하지 않습니다.",
  `- 지연: 입력 이벤트부터 실제 요소 위치/카메라 DOM 변경이 반영된 다음 애니메이션 프레임까지의 시간입니다. 아래 p95는 ${repeatCount}회 실행의 ${repeatCount * 12}개 표본을 합쳐 계산합니다.`,
  "- 메모리: 명시적 GC 후 CDP Runtime.getHeapUsage의 usedSize로 측정한 JS 힙입니다. 드래그·이동·확대 후를 기준으로, 보드 제목을 50회 편집한 뒤의 증가량을 비교합니다. 브라우저 전체 메모리를 뜻하지 않습니다.",
  "- 자동 저장과 실행 취소를 활성화한 실제 앱에서 측정합니다. 수치는 이 장비·데이터에서의 비교값입니다.",
  "",
  "## 조작 지연",
  "",
  "| 요소 수 | 조작 | 변경 전 p95 | 변경 후 p95 | 감소율 |",
  "| ---: | --- | ---: | ---: | ---: |",
];
const comparisons = [];
for (const count of counts) {
  const old = before.filter((row) => row.count === count),
    next = after.filter((row) => row.count === count);
  if (old.length !== repeatCount || old.length !== next.length)
    throw Error(`Repeat counts differ for ${count}.`);
  for (const row of [...old, ...next]) {
    if (row.fixture.nodes !== count || row.fixture.historyEdits !== 50)
      throw Error("Fixture parameters differ.");
    for (const phase of ["drag", "pan", "zoom"])
      if (row[phase].valuesMs.length !== 12)
        throw Error("Expected 12 samples per phase.");
  }
  if (
    new Set([...old, ...next].map((row) => JSON.stringify(row.fixture)))
      .size !== 1
  )
    throw Error("Before/after fixtures differ.");
  const phases = {};
  for (const [phase, title] of [
    ["drag", "드래그"],
    ["pan", "이동"],
    ["zoom", "확대·축소"],
  ]) {
    const a = percentile(
        old.flatMap((row) => row[phase].valuesMs),
        0.95,
      ),
      b = percentile(
        next.flatMap((row) => row[phase].valuesMs),
        0.95,
      );
    phases[phase] = { beforeP95Ms: a, afterP95Ms: b };
    lines.push(
      `| ${count.toLocaleString("en-US")} | ${title} | ${number(a)}ms | ${number(b)}ms | ${reduction(a, b)} |`,
    );
  }
  comparisons.push({
    count,
    runs: old.length,
    phases,
    initialRenderMs: {
      before: median(old.map((row) => row.initialRenderMs)),
      after: median(next.map((row) => row.initialRenderMs)),
    },
    initialHeapBytes: {
      before: median(old.map((row) => row.heap.initial.jsBytes)),
      after: median(next.map((row) => row.heap.initial.jsBytes)),
    },
    historyGrowthBytes: {
      before: median(old.map((row) => row.heap.historyGrowthBytes)),
      after: median(next.map((row) => row.heap.historyGrowthBytes)),
    },
    historyEditsMs: {
      before: median(old.map((row) => row.historyEditsMs)),
      after: median(next.map((row) => row.historyEditsMs)),
    },
  });
}
lines.push(
  "",
  "## 50회 편집 후 이력 메모리",
  "",
  "| 요소 수 | 변경 전 힙 증가 | 변경 후 힙 증가 | 감소율 |",
  "| ---: | ---: | ---: | ---: |",
);
for (const row of comparisons)
  lines.push(
    `| ${row.count.toLocaleString("en-US")} | ${number(row.historyGrowthBytes.before / 1048576)}MiB | ${number(row.historyGrowthBytes.after / 1048576)}MiB | ${reduction(row.historyGrowthBytes.before, row.historyGrowthBytes.after)} |`,
  );
lines.push(
  "",
  "## 첫 표시와 초기 힙",
  "",
  `첫 표시는 페이지 이동부터 모든 요소가 DOM에 나타나고 두 프레임이 지난 시점까지입니다. 두 값 모두 ${repeatCount}회 실행의 중앙값입니다.`,
  "",
  "| 요소 수 | 첫 표시 전 → 후 | 초기 JS 힙 전 → 후 |",
  "| ---: | ---: | ---: |",
);
for (const row of comparisons)
  lines.push(
    `| ${row.count.toLocaleString("en-US")} | ${number(row.initialRenderMs.before)} → ${number(row.initialRenderMs.after)}ms | ${number(row.initialHeapBytes.before / 1048576)} → ${number(row.initialHeapBytes.after / 1048576)}MiB |`,
  );
lines.push(
  "",
  "## 적용한 변경",
  "",
  "- 변경하지 않은 요소 콘텐츠를 React.memo로 재사용하고, 편집 콜백을 안정화해 보드 이동·확대 시 Markdown 등을 다시 파싱하지 않도록 했습니다.",
  "- 실행 취소는 불변 문서 버전을 최대 50개 보관합니다. 바뀌지 않은 항목과 텍스트를 버전 사이에서 공유하며, 편집 시 기존 문서/배열/항목을 직접 변경하지 않습니다.",
  "- 화면 밖 요소의 DOM도 유지해 자동 맞춤, 검색, 장면 미리보기, SVG 내보내기에 사용합니다.",
  "",
  "## 다시 측정하기",
  "",
  "```sh",
  "BENCHMARK_LABEL=baseline PLAYWRIGHT_CHANNEL=chrome npm run benchmark",
  "# 비교할 변경 적용",
  "BENCHMARK_LABEL=optimized PLAYWRIGHT_CHANNEL=chrome npm run benchmark",
  "npm run benchmark:report",
  "```",
  "",
  "Playwright Chromium을 설치했다면 PLAYWRIGHT_CHANNEL은 생략할 수 있습니다. BENCHMARK_REPEATS로 반복 횟수(기본 3회)를 바꿀 수 있습니다.",
  "",
);
await writeFile(new URL("comparison.md", directory), lines.join("\n"));
await writeFile(
  new URL("comparison.json", directory),
  JSON.stringify({ beforeLabel, afterLabel, comparisons }, null, 2) + "\n",
);
console.log("Wrote reports/performance/comparison.md and comparison.json");
