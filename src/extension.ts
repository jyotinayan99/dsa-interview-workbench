import { explorer, companion } from "./explorer";
import {
  generatedFiles,
  exportBank,
  exportProgress,
  ProgressState,
} from "./library";
import { readProblems } from "./importer";
import { starter } from "./templates";
import * as v from "vscode";
import * as fs from "node:fs";
import * as path from "node:path";
import { homedir } from "node:os";
import { randomBytes, createHash } from "node:crypto";
import { attempt, bank, clearStage, timer, Attempt, Problem } from "./core";
import { run } from "./runner";
import { review } from "./ai";
import { accountStatus, resolveCodex } from "./codex";
const win = v.window,
  ws = v.workspace,
  cmd = v.commands;
const cfg = (name: string) => ws.getConfiguration("repeat").get<any>(name);
export function activate(ctx: v.ExtensionContext) {
  const root = ws.workspaceFolders?.[0]?.uri.fsPath;
  const dir = ctx.storageUri?.fsPath;
  const file = path.join(dir || "", "sessions.json");
  const data: ProgressState =
    dir && fs.existsSync(file)
      ? JSON.parse(fs.readFileSync(file, "utf8"))
      : {
          list: bank(
            JSON.parse(
              fs.readFileSync(ctx.asAbsolutePath("bank.json"), "utf8"),
            ),
          ),
          index: 0,
          history: [],
          layout: "Interview",
        };
  data.pending ??= {};
  if (data.a && !data.last && data.a.lang) data.last = data.a.lang;
  if (data.layout === "Extended") data.layout = "Interview";
  const isCoding = () =>
    data.a?.stage === "Implementation" || data.a?.stage === "Complete";
  function contexts() {
    const uri = win.activeTextEditor?.document.uri.toString();
    const a = data.a;
    for (const [key, stage, name] of [
      ["approachActive", "Approach", "Approach"],
      ["solutionActive", "Implementation", "source"],
    ]) {
      void cmd.executeCommand(
        "setContext",
        "repeat." + key,
        !!root &&
          !!a &&
          a.stage === stage &&
          uri === location(a, name).toString(),
      );
    }
  }
  ctx.subscriptions.push(win.onDidChangeActiveTextEditor(contexts));
  let busy = "",
    error = "",
    results: any[] = [],
    controller: AbortController | undefined;
  const views = new Set<v.WebviewView>();
  let codexConnected = false;
  let pastePanel: v.WebviewPanel | undefined;
  const codexExecutable = () =>
    resolveCodex(
      cfg("codex"),
      v.extensions.getExtension("openai.chatgpt")?.extensionPath,
    );
  function openPastePanel() {
    if (pastePanel) {
      pastePanel.reveal(v.ViewColumn.One);
      return;
    }
    const panel = v.window.createWebviewPanel(
      "repeat.importText",
      "Import problem text",
      v.ViewColumn.One,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [v.Uri.joinPath(ctx.extensionUri, "media")],
      },
    );
    pastePanel = panel;
    ctx.subscriptions.push(panel);
    panel.onDidDispose(() => {
      if (pastePanel === panel) pastePanel = undefined;
    });
    const nonce = randomBytes(18).toString("hex");
    const url = (name: string) =>
      panel.webview.asWebviewUri(
        v.Uri.joinPath(ctx.extensionUri, "media", name),
      );
    panel.webview.html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${panel.webview.cspSource}; script-src 'nonce-${nonce}'"><link rel="stylesheet" href="${url("import.css")}"></head><body><main><h1>Import problems</h1><p>Paste a problem title on the first line, followed by the statement and Input:/Output: examples. You can also paste problem-bank JSON. Separate multiple text problems with a line containing === PROBLEM ===.</p><label for="text">Problem text or JSON</label><textarea id="text" spellcheck="false" autofocus placeholder="Problem title&#10;&#10;Problem statement&#10;&#10;Input: 2 3&#10;Output: 5"></textarea><div class="actions"><button id="continue">Continue to import</button><button id="cancel">Cancel</button></div><p id="status" role="status"></p></main><script nonce="${nonce}" src="${url("import.js")}"></script></body></html>`;
    panel.webview.onDidReceiveMessage((m) => {
      if (m.type === "cancel") {
        panel.dispose();
        return;
      }
      if (m.type === "import" && typeof m.text === "string") {
        if (busy) {
          void panel.webview.postMessage({
            type: "error",
            message: "Wait until the current operation finishes.",
          });
          return;
        }
        void dispatch({ type: "importText", raw: m.text, paste: true }).finally(
          () => {
            if (pastePanel === panel)
              void panel.webview.postMessage({
                type: error ? "error" : "ready",
                message: error.slice(0, 400),
              });
          },
        );
      }
    });
  }
  function save() {
    if (!dir) return;
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file + ".tmp", JSON.stringify(data), { mode: 0o600 });
    fs.renameSync(file + ".tmp", file);
  }
  const strictMode = () =>
    ctx.workspaceState.get<boolean>("strictOverride") ?? cfg("strict");
  const library = explorer(
    () => data.list,
    (i) =>
      data.a && i === data.index
        ? data.a.stage
        : data.pending?.[i]
          ? "Resume"
          : data.history.some(
                (x) =>
                  x.problem.title === data.list[i].title &&
                  x.stage === "Complete",
              )
            ? "Complete"
            : "",
  );
  ctx.subscriptions.push(
    library,
    cmd.registerCommand("repeat.select", (index: number) => {
      if (!busy && Number.isInteger(index))
        return dispatch({ type: "select", index });
    }),
  );
  function render() {
    library.refresh();
    contexts();
    for (const view of views)
      view.webview.postMessage({
        a: data.a,
        total: data.list.length,
        size: cfg("timerSize"),
        index: data.index,
        busy,
        error,
        results,
        provider: cfg("provider"),
        codexConnected,
        strict: strictMode(),
        layout: data.layout,
      });
  }
  function location(a: Attempt, which: string) {
    if (which === "source" && a.onlineFile) return v.Uri.file(a.onlineFile);
    return v.Uri.file(
      path.join(
        root!,
        ".dsa-repeat",
        a.id,
        which === "source" ? "Solution." + a.lang : which + ".md",
      ),
    );
  }
  async function document(a: Attempt, which: string) {
    const uri = location(a, which);
    if (!fs.existsSync(uri.fsPath)) {
      if (which === "source" && a.onlineFile)
        throw Error(
          "Linked LeetCode file missing. Restore it before continuing.",
        );
      fs.mkdirSync(path.dirname(uri.fsPath), { recursive: true });
      const content =
        which === "Approach"
          ? "## Observations\n\n\n## Pseudocode\n\n\n## Invariant\n\n\n## Time complexity\n\n\n## Space complexity\n\n"
          : starter(a);
      fs.writeFileSync(uri.fsPath, content, { flag: "wx" });
    }
    return ws.openTextDocument(uri);
  }

  const problemUri = (a: Attempt) =>
    v.Uri.from({ scheme: "repeat-problem", path: "/" + a.id + "/Problem.txt" });
  ctx.subscriptions.push(
    ws.registerTextDocumentContentProvider("repeat-problem", {
      provideTextDocumentContent(uri) {
        const a = [
          data.a,
          ...Object.values(data.pending || {}),
          ...data.history,
        ].find((x) => x && problemUri(x).path === uri.path);
        if (!a) return "Reopen this problem from DSA Repeat.";
        const p = a.problem;
        const text = p.statement
          .split("\n")
          .map((line) => line.replace(/(.{1,46})(?:\s+|$)/g, "$1\n").trimEnd())
          .join("\n");
        return [
          p.title,
          "─".repeat(36),
          "",
          text,
          "",
          "Examples",
          "─".repeat(36),
          ...p.cases.map(
            (x, i) =>
              "\nExample " +
              (i + 1) +
              "\nInput     " +
              x.input +
              "\nExpected  " +
              x.expected,
          ),
        ].join("\n");
      },
    }),
  );
  async function applyLayout() {
    await cmd.executeCommand("vscode.setEditorLayout", {
      orientation: 0,
      groups:
        data.layout === "Compact"
          ? [{ size: 1 }]
          : [{ size: 0.57 }, { size: 0.43 }],
    });
  }
  async function editors(reset = false) {
    const a = data.a!;
    const count = data.layout === "Compact" ? 1 : 2;
    if (reset) await applyLayout();
    const show = (doc: v.TextDocument, col: number, preserveFocus = false) =>
      win.showTextDocument(doc, {
        viewColumn: col,
        preview: false,
        preserveFocus,
      });
    await show(await ws.openTextDocument(problemUri(a)), count, true);
    await show(await document(a, "Approach"), 1, !!isCoding());
    if (isCoding()) await show(await document(a, "source"), 1);
  }
  async function leave(a: Attempt) {
    timer(a, "pause");
    const tabs = win.tabGroups.all
      .flatMap((g) => g.tabs)
      .filter(
        (t) =>
          t.input instanceof v.TabInputText &&
          [problemUri(a), location(a, "Approach"), location(a, "source")].some(
            (u) => u.toString() === (t.input as v.TabInputText).uri.toString(),
          ),
      );
    for (const t of tabs)
      if (
        t.isDirty &&
        t.input instanceof v.TabInputText &&
        !(await (await ws.openTextDocument(t.input.uri)).save())
      )
        throw Error("Save your current document before leaving.");
    if (tabs.length) await win.tabGroups.close(tabs, true);
  }
  async function startCode(a: Attempt, change = false) {
    if (a.onlineFile) {
      if (change) return;
      await win.showTextDocument(await document(a, "source"), {
        viewColumn: 1,
        preview: false,
      });
      a.stage = "Implementation";
      timer(a, "start");
      a.messages.push(
        "Interviewer · Test the linked file on LeetCode. Confirm acceptance before submitting for review.",
      );
      await cmd.executeCommand("repeat.tests.focus");
      return;
    }
    const pref = cfg("language");
    let lang = change ? "ask" : pref === "last" ? data.last : pref;
    if (!["cs", "cpp"].includes(lang)) {
      const choice = await win.showQuickPick(["C#", "C++"], {
        title: "Implementation language",
      });
      if (!choice) return;
      lang = choice === "C#" ? "cs" : "cpp";
    }
    if (!change && !a.problem.method) {
      const setting = cfg("execution");
      let mode =
        setting === "auto"
          ? cfg("provider") === "offline"
            ? "console"
            : "solve"
          : setting;
      if (mode === "ask") {
        const choice = await win.showQuickPick(
          ["Solve function", "Console program"],
          { title: "Execution template" },
        );
        if (!choice) return;
        mode = choice === "Solve function" ? "solve" : "console";
      }
      a.solve = mode === "solve";
    }
    if (a.lang !== lang) {
      a.passed = "";
      results = [];
    }
    data.last = a.lang = lang;
    a.stage = "Implementation";
    await win.showTextDocument(await document(a, "source"), {
      viewColumn: 1,
      preview: false,
    });
    if (!change) {
      timer(a, "start");
      a.messages.push(
        "Interviewer · Implementation started. Run all cases before submitting.",
      );
    }
    if (cfg("autoTests")) await cmd.executeCommand("repeat.tests.focus");
  }
  function fingerprint(a: Attempt, code: string) {
    return createHash("sha256")
      .update(JSON.stringify([a.lang, code, a.problem.cases]))
      .digest("hex");
  }
  async function dispatch(m: any) {
    try {
      if (m.type === "edit" && data.a && data.a.stage !== "Complete") {
        data.a.problem = bank([{ ...data.a.problem, cases: m.cases }])[0];
        data.a.passed = "";
        results = [];
        save();
        return;
      }
      if (m.type === "draft" && data.a) {
        data.a.notes = m.text;
        save();
        return;
      }
      if (m.type === "ready") {
        render();
        return;
      }
      if (m.type === "stop") {
        controller?.abort();
        return;
      }
      if (!root || !dir) throw Error("Open a dedicated local folder first.");
      if (busy) return;
      error = "";
      let a = data.a;
      if (m.type === "connectCodex") {
        busy = "Checking Codex";
        controller = new AbortController();
        render();
        const timeout = setTimeout(() => controller?.abort(), 20000);
        try {
          const account = await accountStatus(
            codexExecutable(),
            controller.signal,
          );
          if (controller.signal.aborted)
            throw Error("Codex connection check cancelled.");
          await ws
            .getConfiguration("repeat")
            .update("provider", "codex", v.ConfigurationTarget.Workspace);
          codexConnected = true;
          win.showInformationMessage(
            "Codex connected · " +
              (account.email || "ChatGPT account") +
              (account.planType ? " · " + account.planType : "") +
              (account.workspaceName ? " · " + account.workspaceName : "") +
              ". Reviews use this login.",
          );
        } catch (e) {
          codexConnected = false;
          throw e;
        } finally {
          clearTimeout(timeout);
          busy = "";
          controller = undefined;
        }
        return;
      }
      if (m.type === "paste") {
        openPastePanel();
        return;
      }
      if (m.type === "agentGuide") {
        if (!root) throw Error("Open a local practice folder first.");
        const names = [
          "AGENTS.md",
          "AGENTS/PROBLEM_BANK.md",
          "AGENTS/problem-bank.schema.json",
        ];
        const created: string[] = [],
          skipped: string[] = [];
        for (const name of names) {
          const destination = path.join(root, name);
          // Do not follow preexisting symlinks or overwrite user instructions.
          const folder = path.dirname(destination);
          if (fs.existsSync(folder) && fs.lstatSync(folder).isSymbolicLink()) {
            skipped.push(name);
            continue;
          }
          fs.mkdirSync(folder, { recursive: true });
          try {
            fs.copyFileSync(
              ctx.asAbsolutePath(name),
              destination,
              fs.constants.COPYFILE_EXCL,
            );
            created.push(name);
          } catch (e: any) {
            if (e.code !== "EEXIST") throw e;
            skipped.push(name);
          }
        }
        win.showInformationMessage(
          "Import agent guide: " +
            created.length +
            " file(s) created, " +
            skipped.length +
            " existing file(s) left unchanged. Ask Codex to read AGENTS/PROBLEM_BANK.md.",
        );
        return;
      }
      if (m.type === "browse") {
        await cmd.executeCommand("repeat.library.focus");
        return;
      }
      if (m.type === "web") {
        await v.env.openExternal(
          v.Uri.parse("https://leetcode.com/problemset/"),
        );
        return;
      }
      if (["search", "random", "login"].includes(m.type)) {
        await companion(
          m.type === "search"
            ? "searchProblem"
            : m.type === "random"
              ? "pickOne"
              : "signin",
        );
        return;
      }
      if (m.type === "settings") {
        await cmd.executeCommand(
          "workbench.action.openSettings",
          "@ext:dsa-repeat-local.dsa-repeat",
        );
        return;
      }
      if (m.type === "exportProgress") {
        const downloads = path.join(homedir(), "Downloads");
        const target = fs.existsSync(downloads) ? downloads : homedir();
        const date = new Date().toISOString().slice(0, 10);
        const uri = await win.showSaveDialog({
          title: "Export DSA Repeat progress",
          defaultUri: v.Uri.file(
            path.join(target, "dsa-repeat-progress-" + date + ".json"),
          ),
          filters: { JSON: ["json"] },
        });
        if (!uri) return;
        if (
          uri.scheme !== "file" ||
          !uri.fsPath.toLowerCase().endsWith(".json")
        )
          throw Error("Choose a local .json file.");
        const isSameFile = (a: string, b: string) => {
          const normalize = (p: string) => {
            const resolved = fs.existsSync(p)
              ? fs.realpathSync(p)
              : path.resolve(p);
            return process.platform === "win32"
              ? resolved.toLowerCase()
              : resolved;
          };
          return normalize(a) === normalize(b);
        };
        if (
          isSameFile(uri.fsPath, file) ||
          isSameFile(uri.fsPath, file + ".tmp")
        )
          throw Error("Choose a destination outside the live session state.");
        await ws.fs.writeFile(uri, Buffer.from(exportProgress(data), "utf8"));
        void win
          .showInformationMessage(
            "Progress exported: " + path.basename(uri.fsPath),
            "Open JSON",
          )
          .then((choice) => {
            if (choice === "Open JSON")
              return win.showTextDocument(uri, { preview: false });
          });
        return;
      }
      if (m.type === "export") {
        const uri = await win.showSaveDialog({
          defaultUri: v.Uri.file(path.join(root, "problems.json")),
          filters: { JSON: ["json"] },
        });
        if (!uri) return;
        if (!uri.fsPath.toLowerCase().endsWith(".json"))
          throw Error("Choose a .json file.");
        if (uri.fsPath === file) throw Error("Choose a different destination.");
        await ws.fs.writeFile(uri, Buffer.from(exportBank(data.list)));
        win.showInformationMessage(
          "Exported " +
            data.list.length +
            " problems without attempts or chat.",
        );
        return;
      }
      if (m.type === "wipe") {
        busy = "Cleaning";
        render();
        try {
          const all = [
            ...data.history,
            ...Object.values(data.pending!),
            ...(a ? [a] : []),
          ];
          if (!all.length) {
            win.showInformationMessage("No saved attempts in this workspace.");
            return;
          }
          const mode = await win.showQuickPick(
            [
              "Clear progress only",
              "Clear progress and generated practice files",
            ],
            { title: "Reset this workspace · " + all.length + " attempts" },
          );
          if (!mode) return;
          const linked = new Set(all.map((x) => x.onlineFile).filter(Boolean));
          const files = mode.endsWith("files")
            ? generatedFiles(
                root,
                all.map((x) => x.id),
              ).filter((f) => !linked.has(f))
            : [];
          if (
            (await win.showWarningMessage(
              "Clear all " +
                all.length +
                " attempts, active session, notes, reviews, chat and timers? " +
                (files.length
                  ? "Also move " +
                    files.length +
                    " generated files (including your code) to Trash."
                  : "Keep all editor files.") +
                " Bank, settings and credentials stay. This cannot be undone.",
              { modal: true },
              "Clear attempts",
            )) !== "Clear attempts"
          )
            return;
          const targets = new Set(files);
          const tabs = win.tabGroups.all
            .flatMap((g) => g.tabs)
            .filter(
              (t) =>
                t.input instanceof v.TabInputText &&
                (targets.has(t.input.uri.fsPath) ||
                  t.input.uri.scheme === "repeat-problem"),
            );
          if (
            tabs.some((t) => t.isDirty) ||
            ws.textDocuments.some((d) => d.isDirty && targets.has(d.uri.fsPath))
          )
            throw Error("Save or close unsaved practice files first.");
          if (tabs.length && !(await win.tabGroups.close(tabs, true))) return;
          for (const f of files)
            await ws.fs.delete(v.Uri.file(f), {
              useTrash: true,
              recursive: false,
            });
          data.a = undefined;
          data.pending = {};
          data.history = [];
          data.index = 0;
          results = [];
          save();
          win.showInformationMessage(
            "Practice progress cleared. Your problem bank is preserved.",
          );
        } finally {
          busy = "";
        }
        return;
      }
      if (m.type === "online") {
        const doc = win.activeTextEditor?.document;
        if (
          !doc ||
          doc.uri.scheme !== "file" ||
          !/[.](cpp|cs)$/i.test(doc.fileName) ||
          !/@lc app=leetcode id=\d+ lang=/.test(doc.getText().slice(0, 2000))
        )
          throw Error(
            "Open a C# or C++ file generated by the LeetCode extension first.",
          );
        const choice = await win.showQuickPick(
          ["Use statement from clipboard", "Match an existing bank problem"],
          {
            title: "Link " + path.basename(doc.fileName) + " to your interview",
          },
        );
        if (!choice) return;
        let i = data.list.length;
        if (choice.startsWith("Use")) {
          const ps = readProblems(await v.env.clipboard.readText());
          if (ps.length !== 1)
            throw Error("Copy one statement with its title first.");
          data.list.push(ps[0]);
        } else {
          const pick = await win.showQuickPick(
            data.list.map((x, i) => ({ label: x.title, i })),
            { title: "Match the linked LeetCode problem" },
          );
          if (!pick) return;
          i = pick.i;
          if (data.pending?.[i] || (a && i === data.index)) {
            win.showWarningMessage("Finish or end the existing attempt first.");
            return;
          }
        }
        m = { type: "select", index: i, link: doc.fileName };
      }
      if (
        a?.onlineFile &&
        a.stage === "Implementation" &&
        ["lcTest", "lcSubmit", "accepted"].includes(m.type)
      ) {
        const doc = await document(a, "source");
        if (m.type === "accepted") {
          const code = doc.getText();
          if (
            (await win.showWarningMessage(
              "Did LeetCode accept this exact version? This is a self-reported result.",
              { modal: true },
              "Yes, accepted",
            )) === "Yes, accepted"
          ) {
            a.passed = fingerprint(a, code);
            a.runs.push("Accepted on LeetCode (self-reported)");
          }
          return;
        }
        const submit = m.type === "lcSubmit";
        if (
          (await win.showWarningMessage(
            (submit ? "Submit " : "Test ") +
              path.basename(doc.fileName) +
              " on LeetCode using the companion extension?",
            { modal: true },
            "Continue",
          )) !== "Continue"
        )
          return;
        if (doc.isDirty && !(await doc.save())) return;
        if (
          await companion(submit ? "submitSolution" : "testSolution", doc.uri)
        )
          a.runs.push(
            submit ? "Online submission requested" : "Online test requested",
          );
        return;
      }
      if (m.type === "solution") {
        if (a?.stage !== "Implementation") return;
        m.type = "submit";
      }
      if (m.type === "toggle" && cfg("provider") !== "offline") {
        await ctx.workspaceState.update("strictOverride", !strictMode());
        return;
      }
      if (["import", "importText"].includes(m.type)) {
        let raw = "";
        if (m.type === "importText") {
          raw = m.raw;
        } else {
          const choice = await win.showQuickPick(
            [
              "Paste or type problem text…",
              "Import file · JSON or text",
              "LeetCode · paste copied statement or JSON",
              "Import selected editor text",
            ],
            { title: "Import problems" },
          );
          if (!choice) return;
          if (choice.startsWith("Paste or type")) {
            openPastePanel();
            return;
          }
          if (choice.startsWith("Import file")) {
            const uri = (
              await win.showOpenDialog({
                canSelectMany: false,
                filters: { Problems: ["json", "txt", "md"] },
              })
            )?.[0];
            if (!uri) return;
            raw = fs.readFileSync(uri.fsPath, "utf8");
          } else if (choice.startsWith("LeetCode"))
            raw = await v.env.clipboard.readText();
          else {
            const editor = win.activeTextEditor;
            if (editor && !editor.selection.isEmpty)
              raw = editor.document.getText(editor.selection);
          }
        }
        const incoming = readProblems(raw);
        if (!incoming.length) throw Error("Empty import");
        const action = await win.showQuickPick(
          ["Add and solve", "Add to bank", "Replace bank"],
          {
            title: incoming.length + " problem(s) · " + incoming[0].title,
            placeHolder: "Check imported examples before running",
          },
        );
        if (!action) return;
        if (action === "Replace bank") {
          if (
            (await win.showWarningMessage(
              "Archive attempts and replace this bank?",
              { modal: true },
              "Replace",
            )) !== "Replace"
          )
            return;
          if (a) {
            await leave(a);
            data.history.push(a);
          }
          data.history.push(...Object.values(data.pending!));
          data.pending = {};
          data.list = incoming;
          if (m.paste) pastePanel?.dispose();
          data.index = 0;
          data.a = undefined;
          results = [];
          return;
        }
        const index = data.list.length;
        data.list.push(...incoming);
        if (m.paste) pastePanel?.dispose();
        if (action === "Add to bank") return;
        m = { type: "select", index };
      }
      if (m.type === "pick") {
        const picked = await win.showQuickPick(
          data.list.map((p, i) => ({
            label: i + 1 + ". " + p.title,
            i,
            description: data.pending?.[i]
              ? "Resume"
              : i === data.index && a
                ? "Current"
                : "",
          })),
          { placeHolder: "Find a problem" },
        );
        if (!picked) return;
        m = { type: "select", index: picked.i };
      }
      if (m.type === "prev" || m.type === "next")
        m = {
          type: "select",
          index:
            (data.index + (m.type === "prev" ? -1 : 1) + data.list.length) %
            data.list.length,
        };
      if (m.type === "open") {
        await cmd.executeCommand("repeat.desk.focus");
        if (!a) return await dispatch({ type: "select", index: data.index });
        await editors();
      } else if (m.type === "end" && a) {
        if (
          (await win.showWarningMessage(
            "Archive this attempt and close its editors?",
            { modal: true },
            "End session",
          )) !== "End session"
        )
          return;
        await leave(a);
        data.history.push(a);
        data.a = undefined;
        results = [];
      } else if (m.type === "select") {
        const i = m.index;
        if (!data.list[i]) return;
        if (a && i === data.index) {
          await editors();
          return;
        }
        if (a) {
          await leave(a);
          if (a.stage === "Complete") data.history.push(a);
          else data.pending![data.index] = a;
        }
        data.index = i;
        data.a = data.pending![i] || attempt(structuredClone(data.list[i]), "");
        delete data.pending![i];
        if (m.link) {
          data.a.onlineFile = m.link;
          data.a.lang = /[.]cs$/i.test(m.link) ? "cs" : "cpp";
        }
        await cmd.executeCommand("repeat.desk.focus");
        results = [];
        save();
        render();
        const oldPanel = [...views].find((w) => w.viewType === "repeat.tests");
        if (!isCoding() && oldPanel?.visible)
          await cmd.executeCommand("workbench.action.closePanel");
        await editors(!a && win.tabGroups.all.every((g) => !g.tabs.length));
        if (isCoding() && cfg("autoTests"))
          await cmd.executeCommand("repeat.tests.focus");
      } else if (m.type === "layout" || m.type === "reset") {
        const preset =
          m.type === "reset"
            ? "Interview"
            : await win.showQuickPick(["Compact", "Interview"]);
        if (preset) {
          if (a) {
            const wasRunning = !!a.started;
            await leave(a);
            if (wasRunning) timer(a, "start");
          }
          data.layout = preset;
          if (a) await editors(true);
          else await applyLayout();
        }
      } else if (m.type === "key") {
        const key = await win.showInputBox({
          password: true,
          prompt: "Responses API key (empty clears saved key)",
        });
        if (key !== undefined) {
          if (key) await ctx.secrets.store("api", key);
          else await ctx.secrets.delete("api");
        }
      } else if (m.type === "history") {
        const items = [
          ...data.history,
          ...Object.values(data.pending!),
          ...(a ? [a] : []),
        ].reverse();
        const picked = await win.showQuickPick(
          items.map((x) => ({
            label: x.problem.title,
            description: new Date(+x.id).toLocaleString() + " · " + x.stage,
            x,
          })),
        );
        if (picked)
          await win.showTextDocument(
            await ws.openTextDocument({
              language: "json",
              content: JSON.stringify(picked.x, null, 2),
            }),
          );
      } else if (a) {
        if (m.type === "begin" && a.stage === "Ready") await startCode(a);
        if (m.type === "language" && a.stage === "Implementation")
          await startCode(a, true);
        if (m.type === "clear") {
          results = [];
          a.passed = "";
        }
        if (m.type === "timer" && a.stage !== "Complete") timer(a, m.action);
        if (m.type === "notes") a.notes = m.text;
        if (m.type === "cases" && a.stage !== "Complete") {
          a.problem = bank([{ ...a.problem, cases: m.cases }])[0];
          results = [];
          a.passed = "";
        }
        if (m.type === "run" && isCoding() && !a.onlineFile) {
          busy = "Running";
          controller = new AbortController();
          a.passed = "";
          results = [];
          render();
          if (a.problem.cases.some((t) => !t.input && !t.expected))
            throw Error("Enter input or expected output for each blank case.");
          const source = (await document(a, "source")).getText();
          const single = Number.isInteger(m.index) && a.problem.cases[m.index];
          const input = single
            ? { ...a, problem: { ...a.problem, cases: [single] } }
            : a;
          const started = Date.now();
          const done = await run(input, source, cfg, controller.signal);
          if (
            controller.signal.aborted ||
            source !== (await document(a, "source")).getText()
          )
            throw Error("Cancelled or source changed. Run again.");
          if (single) results[m.index] = done[0];
          else results = done;
          if (!single && done.every((r) => r.pass))
            a.passed = fingerprint(a, source);
          a.runs.push("Build + run: " + (Date.now() - started) + " ms");
          a.runs.push(
            new Date().toISOString() +
              " " +
              done.filter((r) => r.pass).length +
              "/" +
              done.length +
              " passed",
          );
        }
        if (
          ["chat", "hint", "submit"].includes(m.type) &&
          a.stage !== "Complete" &&
          a.stage !== "Ready"
        ) {
          const submit = m.type === "submit",
            coding = a.stage === "Implementation";
          if (submit) timer(a, "pause");
          busy = "Reviewing";
          controller = new AbortController();
          render();
          const doc = await document(a, coding ? "source" : "Approach");
          const source = doc.getText();
          if (submit && coding && a.passed !== fingerprint(a, source))
            throw Error(
              a.onlineFile
                ? "Confirm acceptance in DSA Tests for this version first."
                : "Run and pass all cases on this version first.",
            );
          if (submit) {
            (a.reviews ??= []).push({
              stage: a.stage,
              at: Date.now(),
              text: source,
            });
            save();
          }
          const provider = cfg("provider");
          if (provider === "offline") {
            if (!submit)
              throw Error("Choose a provider in DSA Repeat settings to chat.");
            if (
              (await win.showWarningMessage(
                "Self-assess this stage as cleared?",
                { modal: true },
                "Clear",
              )) === "Clear"
            ) {
              if (doc.getText() !== source || controller.signal.aborted)
                throw Error("Changed or cancelled");
              clearStage(a, "Self");
            }
          } else {
            if (!ctx.workspaceState.get("consent." + provider)) {
              if (
                (await win.showWarningMessage(
                  "Send the problem, current editor submission and recent chat to " +
                    provider +
                    "? Usage may cost money.",
                  { modal: true },
                  "Allow",
                )) !== "Allow"
              )
                return;
              await ctx.workspaceState.update("consent." + provider, true);
            }
            let key = "";
            if (provider === "api") {
              const env = path.join(root, ".env");
              key =
                (await ctx.secrets.get("api")) ||
                process.env.OPENAI_API_KEY ||
                (fs.existsSync(env)
                  ? fs
                      .readFileSync(env, "utf8")
                      .match(/^OPENAI_API_KEY=(.+)$/m)?.[1]
                      ?.trim()
                  : "") ||
                "";
            }
            const input = JSON.stringify({
              action: m.type,
              interviewMode: strictMode() ? "strict" : "lenient",
              question: m.text,
              execution: a.solve
                ? "Solution.Solve receives the entire raw input string and returns the expected output string"
                : undefined,
              stage: a.stage,
              problem: a.problem,
              submission: source,
              history: a.messages.slice(-12),
            });
            const timeout = setTimeout(() => controller?.abort(), 120000);
            let r;
            try {
              const reviewConfig = (k: string) =>
                k === "codex" && provider === "codex"
                  ? codexExecutable()
                  : cfg(k);
              r = await review(reviewConfig, key, input, controller.signal);
              if (provider === "codex") codexConnected = true;
            } finally {
              clearTimeout(timeout);
            }
            if (controller.signal.aborted || doc.getText() !== source)
              throw Error("Cancelled or edited during review. Submit again.");
            a.messages.push("You · " + (m.text || m.type));
            if (m.type === "hint") a.hints++;
            const strict = strictMode() && m.type !== "hint";
            a.messages.push(
              "Interviewer · " +
                r.verdict +
                (strict
                  ? r.verdict === "clear"
                    ? ""
                    : " — " +
                      (coding
                        ? "How would you verify the result on an edge case?"
                        : "What invariant and complexity justify your approach?")
                  : " — " + r.feedback),
            );
            if (submit && r.verdict === "clear") clearStage(a, provider);
          }
          if (submit && a.concept && !coding)
            a.messages.push(
              "Interviewer · Approach cleared. Start implementation when ready.",
            );
        }
      }
    } catch (e: any) {
      error = String(e.message).slice(0, 4000);
      if (busy === "Running") data.a?.runs.push(error);
      if (busy === "Reviewing" && cfg("provider") === "codex")
        codexConnected = false;
      if (m.paste)
        void pastePanel?.webview.postMessage({
          type: "error",
          message: error.slice(0, 400),
        });
      win.showErrorMessage(error.slice(0, 200));
    } finally {
      if (
        !["ready", "stop", "edit", "draft"].includes(m.type) &&
        (!busy || ["run", "submit", "chat", "hint"].includes(m.type))
      ) {
        busy = "";
        controller = undefined;
        save();
        render();
      }
    }
  }
  for (const id of ["desk", "tests"])
    ctx.subscriptions.push(
      win.registerWebviewViewProvider("repeat." + id, {
        resolveWebviewView(view) {
          const w = view.webview,
            media = v.Uri.joinPath(ctx.extensionUri, "media"),
            nonce = randomBytes(18).toString("hex");
          views.add(view);
          view.onDidDispose(() => views.delete(view));
          view.onDidChangeVisibility(render);
          w.options = { enableScripts: true, localResourceRoots: [media] };
          w.onDidReceiveMessage((m) => {
            if (!busy || ["stop", "ready"].includes(m.type)) void dispatch(m);
          });
          const url = (name: string) =>
            w.asWebviewUri(v.Uri.joinPath(media, name));
          w.html = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${w.cspSource}; script-src 'nonce-${nonce}'"><link rel="stylesheet" href="${url("ui.css")}"></head><body id="${id}"><script nonce="${nonce}" src="${url("ui.js")}"></script></body></html>`;
        },
      }),
    );
  for (const type of [
    "browse",
    "export",
    "exportProgress",
    "connectCodex",
    "paste",
    "agentGuide",
    "wipe",
    "online",
    "search",
    "random",
    "login",
    "web",
    "submit",
    "solution",
    "prev",
    "pick",
    "language",
    "end",
    "open",
    "layout",
    "reset",
    "history",
    "next",
    "key",
    "import",
  ])
    ctx.subscriptions.push(
      cmd.registerCommand("repeat." + type, () =>
        busy ? undefined : dispatch({ type }),
      ),
    );
  ctx.subscriptions.push(
    ws.onDidChangeConfiguration((e) => {
      if (
        e.affectsConfiguration("repeat.codex") ||
        e.affectsConfiguration("repeat.provider")
      )
        codexConnected = false;
      render();
    }),
    {
      dispose: () => controller?.abort(),
    },
  );
  if (
    data.a &&
    ws.getConfiguration("repeat").inspect<boolean>("startup")?.workspaceValue
  )
    void dispatch({ type: "open" });
}
