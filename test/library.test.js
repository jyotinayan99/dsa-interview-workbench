const { test } = require("node:test");
const assert = require("node:assert/strict");
const { exportBank, generatedFiles } = require("../out/library");
const { readProblems } = require("../out/importer");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
test("offline round trip retains cases and methods, excludes private state", () => {
  const list = require("../bank.json");
  const json = exportBank(
    list.map((p) => ({
      ...p,
      onlineFile: "PRIVATE",
      messages: ["PRIVATE"],
      notes: "PRIVATE",
      solution: "PRIVATE",
    })),
  );
  assert(!json.includes("PRIVATE"));
  assert.deepEqual(readProblems(json), list);
});
test("cleanup only targets known files in tracked attempt directories", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "repeat-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const id = "1734567890123",
    dir = path.join(root, ".dsa-repeat", id);
  fs.mkdirSync(dir, { recursive: true });
  for (const name of [
    "Solution.cs",
    "Approach.md",
    "other.txt",
    "bank.json",
    ".env",
  ])
    fs.writeFileSync(path.join(dir, name), "");
  if (process.platform !== "win32") {
    fs.symlinkSync(path.join(dir, ".env"), path.join(dir, "Solution.cpp"));
    fs.symlinkSync(dir, dir + "1");
  }
  assert.deepEqual(
    generatedFiles(root, [id, id, "..", "../outside", id + "1"]),
    ["Approach.md", "Solution.cs"].map((f) => path.join(dir, f)),
  );
  assert.deepEqual(generatedFiles(root, []), []);
});
test(
  "linked directory cannot redirect cleanup",
  { skip: process.platform === "win32" },
  (t) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "repeat-"));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    fs.mkdirSync(path.join(root, "1734567890123"));
    fs.writeFileSync(path.join(root, "1734567890123", "Solution.cs"), "");
    fs.symlinkSync(root, path.join(root, ".dsa-repeat"));
    assert.deepEqual(generatedFiles(root, ["1734567890123"]), []);
  },
);

test("progress export includes active, paused and archived attempts without mutating the session", () => {
  const { exportProgress } = require("../out/library");
  const { attempt } = require("../out/core");
  const list = require("../bank.json");
  const current = attempt(list[0], "cs");
  current.started = 1700000000000;
  current.ms = 1000;
  current.notes = "Review edge cases";
  current.messages = ["Interviewer · clarify"];
  current.reviews = [
    { stage: "Approach", at: 1700000000000, text: "My approach" },
  ];
  const paused = attempt(list[1], "cpp");
  paused.stage = "Implementation";
  paused.ms = 12000;
  const archived = attempt(list[2], "cpp");
  archived.stage = "Complete";
  archived.runs = ["3/3 passed"];
  const state = {
    list,
    index: 0,
    a: current,
    history: [archived],
    pending: { 1: paused },
    layout: "Interview",
    last: "cs",
    apiKey: "SECRET",
  };
  const before = structuredClone(state);
  const output = JSON.parse(exportProgress(state, 1700000005000));
  assert.equal(output.format, "dsa-repeat-progress");
  assert.equal(output.exportedAt, "2023-11-14T22:13:25.000Z");
  assert.deepEqual(output.a, current);
  assert.deepEqual(output.pending, state.pending);
  assert.deepEqual(output.history, state.history);
  assert.deepEqual(output.list, list);
  assert.equal(output.apiKey, undefined);
  assert.deepEqual(state, before);
});

test("progress export works after clearing all attempts", () => {
  const { exportProgress } = require("../out/library");
  const state = {
    list: require("../bank.json"),
    index: 0,
    history: [],
    pending: {},
    layout: "Interview",
  };
  const output = JSON.parse(exportProgress(state));
  assert.equal(output.a, undefined);
  assert.deepEqual(output.history, []);
  assert.deepEqual(output.pending, {});
  assert.deepEqual(output.list, state.list);
});
