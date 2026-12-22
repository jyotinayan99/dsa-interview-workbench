const { test } = require("node:test"),
  assert = require("node:assert/strict");
const { attempt, bank, timer, clearStage } = require("../out/core");
const { run, execute } = require("../out/runner");
const p = bank(require("../bank.json"))[0];
test("bank strips solution fields", () => {
  assert.equal(bank([{ ...p, solution: "secret" }])[0].solution, undefined);
  assert.throws(() => bank([]));
});
test("timing and clearance", () => {
  const a = attempt(p, "cpp");
  timer(a, "start");
  a.started -= 1000;
  timer(a, "pause");
  assert.ok(a.ms >= 1000);
  clearStage(a, "Self");
  assert.equal(a.stage, "Ready");
  a.stage = "Implementation";
  timer(a, "start");
  clearStage(a, "Self");
  assert.equal(a.stage, "Implementation");
  a.passed = "hash";
  clearStage(a, "Self");
  assert.equal(a.stage, "Complete");
  assert.equal(a.started, 0);
});
for (const lang of ["cpp", "cs"]) {
  const cfg = (k) =>
    ({
      cpp: "g++",
      flags: ["-std=c++17"],
      timeout: 4,
      dotnet: "dotnet",
      target: process.env.TEST_TARGET || "net8.0",
    })[k];
  test(
    lang + " compile and execute two cases",
    {
      skip:
        require("node:child_process").spawnSync(
          cfg(lang === "cpp" ? "cpp" : "dotnet"),
          ["--version"],
        ).status !== 0,
    },
    async () => {
      const source =
        lang === "cpp"
          ? "#include <iostream>\nint main(){int s=0,x;while(std::cin>>x)s+=x;std::cout<<s;}"
          : "Console.WriteLine(Console.ReadLine()!.Split().Select(int.Parse).Sum());";
      const result = await run(
        attempt(p, lang),
        source,
        cfg,
        new AbortController().signal,
      );
      assert.deepEqual(
        result.map((x) => x.pass),
        [true, true],
      );
    },
  );
}
test("timeout", async () =>
  assert.rejects(
    execute(
      process.execPath,
      ["-e", "setInterval(()=>{},1000)"],
      process.cwd(),
      "",
      100,
      new AbortController().signal,
    ),
    /Time limit/,
  ));
test("missing compiler", async () =>
  assert.rejects(
    execute(
      "no-such-test-executable",
      [],
      process.cwd(),
      "",
      500,
      new AbortController().signal,
    ),
    /ENOENT/,
  ));
test("approach clearance waits for language selection", () => {
  const a = attempt(p, "");
  clearStage(a, "Self");
  timer(a, "start");
  assert.equal(a.started, 0);
  assert.equal(a.lang, "");
});
test("unsafe method names rejected", () =>
  assert.throws(() => bank([{ ...p, method: "Bad()" }])));
test("C++ single argument driver", async () => {
  const a = attempt(bank(require("../bank.json"))[1], "cpp");
  a.problem.cases = [{ input: "hello", expected: "5" }];
  const source = require("../out/templates")
    .starter(a)
    .replace("// Write your solution here", "return s.size();");
  const results = await run(
    a,
    source,
    (k) => ({ cpp: "g++", flags: ["-std=c++17"], timeout: 5 })[k],
    new AbortController().signal,
  );
  assert.ok(results[0].pass);
});
const { readProblems } = require("../out/importer");
test("saved question HTML, no reference solutions", () => {
  const [p] = readProblems(
    JSON.stringify({
      data: {
        question: {
          title: "Echo",
          content:
            "<p>Echo a string.</p><pre><b>Input:</b> &quot;ab&quot;\n<b>Output:</b> ab</pre>",
          solution: "hidden",
        },
      },
    }),
  );
  assert.deepEqual(p.cases, [{ input: '"ab"', expected: "ab" }]);
  assert.equal(p.solution, undefined);
});
test("plain text and mixed import", () => {
  assert.equal(
    readProblems("Sum\nAdd.\nInput: 2 3\nOutput: 5\nInput: 1 1\nOutput: 2").at(
      0,
    ).cases.length,
    2,
  );
  assert.equal(
    readProblems(JSON.stringify([p, { title: "Extra", content: "Print 42" }]))
      .length,
    2,
  );
  assert.throws(() => readProblems("https://leetcode.com/problems/foo"));
});
test("Solve receives multiline input without final runner newline", async () => {
  const a = attempt(
    { ...p, cases: [{ input: "one\ntwo", expected: "one\ntwo" }] },
    "cpp",
  );
  a.solve = true;
  const source = require("../out/templates")
    .starter(a)
    .replace("// Return the expected output as text.", "return input;");
  const results = await run(
    a,
    source,
    (k) => ({ cpp: "g++", flags: ["-std=c++17"], timeout: 5 })[k],
    new AbortController().signal,
  );
  assert.ok(results[0].pass);
});

test("paste multiple problems with multiline examples and markdown labels", () => {
  const list = readProblems(
    "# Matrix\nRead a matrix.\nExample 1:\n**Input:**\n2\n1 2\n3 4\n**Output:**\n10\nExplanation: sum.\n=== PROBLEM ===\nTitle: Echo\nPrint input.\nInput: abc Output: abc\nConstraints: none.",
  );
  assert.equal(list.length, 2);
  assert.equal(list[0].title, "Matrix");
  assert.deepEqual(list[0].cases, [{ input: "2\n1 2\n3 4", expected: "10" }]);
  assert.equal(list[1].title, "Echo");
  assert.deepEqual(list[1].cases, [{ input: "abc", expected: "abc" }]);
});
test("pasted fenced JSON and missing examples", () => {
  assert.deepEqual(
    readProblems("\x60\x60\x60json\n" + JSON.stringify([p]) + "\n\x60\x60\x60"),
    [p],
  );
  const result = readProblems("Question\nExplain the problem.");
  assert.deepEqual(result[0].cases, [{ input: "", expected: "" }]);
});
