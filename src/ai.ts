import { Config } from "./runner";
import {
  reviewSchema as schema,
  interviewRules as rules,
  codexReview,
} from "./codex";
export async function review(
  c: Config,
  key: string,
  input: string,
  signal: AbortSignal,
) {
  let raw = "";
  if (c("provider") === "api") {
    if (!key) throw Error("Store an AI key or configure .env first");
    const res = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      signal,
      body: JSON.stringify({
        model: c("model"),
        store: false,
        instructions: rules,
        input,
        text: {
          format: { type: "json_schema", name: "review", strict: true, schema },
        },
      }),
    });
    if (!res.ok) throw Error("Responses API HTTP " + res.status);
    const body: any = await res.json();
    raw = body.output
      .flatMap((o: any) => o.content || [])
      .find((o: any) => o.type === "output_text")?.text;
  } else raw = await codexReview(c("codex"), input, signal);
  const result = JSON.parse(raw);
  if (
    !schema.properties.verdict.enum.includes(result.verdict) ||
    typeof result.feedback !== "string"
  )
    throw Error("Invalid review");
  return result;
}
