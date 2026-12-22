# Convert text to the DSA Repeat problem bank

This guide is for Codex or another coding agent working with user-supplied DSA problem text.
The task is data conversion, not problem solving.

## Contract

Return a nonempty JSON array using problem-bank.schema.json.

```json
[
  {
    "title": "Echo a line",
    "statement": "Read one line and print it unchanged.",
    "cases": [
      { "input": "hello", "expected": "hello" },
      { "input": "a b", "expected": "a b" }
    ]
  }
]
```

- Keep the title, problem statement, input/output requirements, constraints and public examples. No solution, hints, complexity target unless part of the statement, editorial, approach, or algorithm tags.
- Each test case has input and expected fields, both strings. Encode actual line breaks as JSON newline escapes; preserve spacing and quotes where meaningful. Output is literal text, not a structured JSON value.
- Copy known examples faithfully. Do not invent an expected result. When examples are missing, include one blank input/expected pair and tell the user to fill it in before running.
- Do not silently change the input contract to suit a language. The default console template reads stdin and writes stdout. The optional Solve template receives the entire input as a string and returns a string. A problem can specify an optional method name ONLY when its signature is exactly one raw string argument returning a signed 32-bit integer. This does not support arbitrary LeetCode signatures.
- For a list of problems, keep source order, give each its own object, and do not mix their cases. If the user supplies an existing bank or its exported copy, check titles case-insensitively for intended duplicates. Ask before replacing existing entries. Do not inspect attempt files to deduplicate.
- Validate the JSON against the schema; if uncertain about an example, flag it instead of guessing.

## Import or append

1. Write only the new problems to a new file such as import-problems.json (or return the JSON directly for the paste dialog).
2. In VS Code use DSA Repeat: Import Problem Bank → Import file, or DSA Repeat: Paste or Type Problem Text and paste the JSON.
3. Choose Add to bank to append without changing existing attempts and order, or Add and solve to start the first imported problem. Import adds the supplied entries as-is; it does not automatically deduplicate them.
4. Use Replace bank only if the user expressly wants a replacement; it archives active/paused attempts. Export bank and Export progress are separate actions.

Never edit sessions.json, generated attempt files, VS Code state, or secrets for this operation. Editing the bundled bank.json does not update an existing workspace's problem bank.

## Text input without AI

Paste a title on the first line, then the statement and Input:/Output: examples. Include an explicit line containing === PROBLEM === between multiple problems. The built-in parser is deterministic and best-effort; use JSON when precise case boundaries or unusual formatting matter.

## Example instruction to Codex

"Read AGENTS.md and AGENTS/PROBLEM_BANK.md. Convert the problem text I supply into import-problems.json using the schema. Only preserve the problem and provided examples; don't solve it or access earlier solutions. Create only new entries for append."
