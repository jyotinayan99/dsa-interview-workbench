import { bank, Problem } from "./core";
export function readProblems(raw: string): Problem[] {
  const text = raw
    .trim()
    .replace(/^\`\`\`(?:json)?[ \t]*\r?\n([\s\S]*?)\r?\n\`\`\`$/i, "$1")
    .trim();
  if (!text || text.length > 5000000)
    throw Error("Paste a statement or select a file up to 5 MB.");
  if (/^[\[{]/.test(text)) {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) return parsed.flatMap(parseObject);
    return parseObject(parsed);
  }
  return text
    .split(/^\s*=== PROBLEM ===\s*$/m)
    .map((x) => x.trim())
    .filter(Boolean)
    .flatMap(fromText);
}
function parseObject(value: any) {
  if (value?.statement && value?.cases) return bank([value]);
  const q = value?.data?.question ?? value?.question ?? value;
  if (!q?.title || typeof q.content !== "string")
    throw Error("Expected a bank item or a saved data.question response.");
  const entities: Record<string, string> = {
    "&nbsp;": " ",
    "&quot;": '"',
    "&lt;": "<",
    "&gt;": ">",
    "&amp;": "&",
    "&#39;": "'",
  };
  const content = String(q.content)
    .replace(/<(?:br|\/p|\/pre|\/li)\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&(?:nbsp|quot|lt|gt|amp|#39);/g, (x) => entities[x] || x);
  return fromText(q.title + "\n" + content);
}
/** Extract only examples actually present in the statement. Do not guess outputs. */
function fromText(text: string) {
  const [heading, ...body] = text.replace(/\r/g, "").split("\n");
  const title = heading
    .replace(/^#{1,6}\s+/, "")
    .replace(/^title:\s*/i, "")
    .trim();
  const statement = body.join("\n").trim();
  if (!title || !statement)
    throw Error(
      "Include a title on line one and a statement below it. URLs alone cannot be imported.",
    );
  // Normalize Markdown labels, support inline and multiline examples, and
  // stop at recognized explanation/constraint/next-example headings.
  const examples = statement
    .replace(
      /\*\*(Input|Output|Expected(?: output)?|Explanation|Constraints|Note|Example(?: \d+)?):\*\*/gi,
      "$1:",
    )
    .replace(
      /\*\*(Input|Output|Expected(?: output)?|Explanation|Constraints|Note|Example(?: \d+)?)\*\*:/gi,
      "$1:",
    )
    .replace(/^[ \t]*\`\`\`[^\n]*$/gm, "");
  const labels =
    /(?:^|[ \t]+)(Input|Output|Expected(?: output)?)\s*:[ \t]*|^\s*(?:#{1,6}\s*)?(?:Example\s*\d*|Explanation|Constraints|Notes?|Follow[- ]up|Hints?)\s*:/gim;
  const matches = [...examples.matchAll(labels)];
  const cases: Problem["cases"] = [];
  let input: string | undefined;
  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const value = examples
      .slice(m.index! + m[0].length, matches[i + 1]?.index ?? examples.length)
      .trim();
    const kind = m[1]?.toLowerCase();
    if (kind === "input") input = value;
    else if (kind && input !== undefined) {
      cases.push({ input, expected: value });
      input = undefined;
    } else input = undefined;
  }
  return bank([
    {
      title,
      statement,
      cases: cases.length ? cases : [{ input: "", expected: "" }],
    },
  ]);
}
