export type Problem = {
  title: string;
  method?: string;
  statement: string;
  cases: { input: string; expected: string }[];
};
export function bank(input: any): Problem[] {
  if (!Array.isArray(input) || !input.length)
    throw Error("Expected a nonempty JSON array");
  return input.map(({ title, statement, cases, method }) => {
    if (
      !title?.trim() ||
      !statement?.trim() ||
      !Array.isArray(cases) ||
      !cases.length
    )
      throw Error("Missing problem title, statement or cases");
    if (
      method !== undefined &&
      (typeof method !== "string" || !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(method))
    )
      throw Error("Invalid method");
    return {
      title,
      ...(method ? { method } : {}),
      statement,
      cases: cases.map(({ input, expected }) => {
        if (typeof input !== "string" || typeof expected !== "string")
          throw Error("Case fields must be strings");
        return { input, expected };
      }),
    };
  });
}
export function attempt(problem: Problem, lang: string) {
  return {
    problem,
    lang,
    solve: false,
    onlineFile: "",
    id: String(Date.now()),
    stage: "Approach",
    started: 0,
    ms: 0,
    conceptMs: 0,
    hints: 0,
    reviews: [] as { stage: string; at: number; text: string }[],
    notes: "",
    messages: [] as string[],
    runs: [] as string[],
    passed: "",
    concept: "",
    implementation: "",
  };
}
export type Attempt = ReturnType<typeof attempt>;
export function elapsed(a: Attempt) {
  return a.ms + (a.started ? Math.max(0, Date.now() - a.started) : 0);
}
export function timer(a: Attempt, action: string) {
  if (action === "reset") {
    a.ms = a.started = 0;
  }
  if (action === "pause") {
    a.ms = elapsed(a);
    a.started = 0;
  }
  if (
    action === "start" &&
    !a.started &&
    ["Approach", "Implementation"].includes(a.stage)
  )
    a.started = Date.now();
}
export function clearStage(a: Attempt, by: string) {
  timer(a, "pause");
  if (a.stage === "Approach") {
    a.concept = by;
    a.conceptMs = a.ms;
    a.ms = 0;
    a.stage = "Ready";
  } else if (a.stage === "Implementation" && a.passed) {
    a.implementation = by;
    a.stage = "Complete";
  }
}
