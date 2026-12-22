import * as fs from "node:fs";
import * as path from "node:path";
import { bank, Problem, Attempt } from "./core";
export function exportBank(list: Problem[]) {
  const text = JSON.stringify(bank(list), null, 2) + "\n";
  if (text.length > 5000000) throw Error("Bank exceeds the 5 MB import limit.");
  return text;
}
/** The persisted session data, excluding VS Code settings and secrets. */
export type ProgressState = {
  list: Problem[];
  index: number;
  history: Attempt[];
  a?: Attempt;
  layout: string;
  last?: string;
  pending?: Record<number, Attempt>;
};

/** Export an easy-to-read copy of the workspace's sessions.json state. */
export function exportProgress(state: ProgressState, now = Date.now()) {
  // Keep the stored state structure and running-clock timestamp intact.
  // Export time makes elapsed time reproducible without stopping the live timer.
  const { list, index, history, a, pending, layout, last } = state;
  return (
    JSON.stringify(
      {
        format: "dsa-repeat-progress",
        exportedAt: new Date(now).toISOString(),
        list,
        index,
        history,
        a,
        pending: pending ?? {},
        layout,
        last,
      },
      null,
      2,
    ) + "\n"
  );
}

export function generatedFiles(root: string, ids: string[]) {
  const base = path.join(root, ".dsa-repeat");
  const normal = (p: string) =>
    fs.lstatSync(p, { throwIfNoEntry: false })?.isDirectory();
  if (!normal(base)) return [];
  const result: string[] = [];
  for (const id of new Set(ids)) {
    if (!/^\d{13}$/.test(id)) continue;
    const dir = path.join(base, id);
    if (!normal(dir)) continue;
    for (const name of ["Approach.md", "Solution.cs", "Solution.cpp"]) {
      const file = path.join(dir, name);
      if (fs.lstatSync(file, { throwIfNoEntry: false })?.isFile())
        result.push(file);
    }
  }
  return result;
}
