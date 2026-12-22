const api = acquireVsCodeApi(),
  root = document.body;
let state,
  clock,
  draft = "",
  selected = 0,
  last = "",
  menuOpen = false;
function send(type, extra = {}) {
  api.postMessage({ type, ...extra });
}
function el(tag, text = "", parent = root) {
  const node = document.createElement(tag);
  node.textContent = text;
  parent.append(node);
  return node;
}
function row() {
  const n = el("div");
  n.className = "row";
  return n;
}
function button(parent, label, action, disabled = false, primary = false) {
  const n = el("button", label, parent);
  n.onclick = typeof action === "string" ? () => send(action) : action;
  n.disabled = disabled || (!!state.busy && action !== "stop");
  if (primary) n.className = "primary";
  return n;
}
function textarea(parent, label, value) {
  const n = el("textarea", "", parent);
  n.placeholder = label;
  n.setAttribute("aria-label", label);
  n.value = value;
  n.disabled = !!state.busy;
  return n;
}
function tick() {
  const a = state?.a;
  if (!clock || !a) return;
  const s = Math.floor(
    (a.ms + (a.started ? Math.max(0, Date.now() - a.started) : 0)) / 1000,
  );
  clock.textContent = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
}
setInterval(tick, 250);
function paint(data) {
  state = data;
  const { a, total, index, busy, results, provider, strict, error } = data;
  if (last !== a?.id) {
    last = a?.id;
    selected = 0;
    draft = "";
    menuOpen = false;
  }
  const previousScroll = root.scrollTop;
  root.replaceChildren();
  const desk = root.id === "desk";
  const complete = a?.stage === "Complete",
    ready = a?.stage === "Ready",
    coding = a?.stage === "Implementation";
  const stop = (p) => {
    const b = button(p, "■ Stop", "stop", !busy);
    b.className = "stop";
  };
  if (desk) {
    if (a) {
      const head = row();
      el("small", a.stage.toUpperCase(), head);
      el(
        "span",
        a.started
          ? "● Running"
          : complete
            ? "✓ Complete"
            : ready
              ? "✓ Cleared"
              : a.ms
                ? "Paused"
                : "Ready",
        head,
      );
      clock = el("strong");
      clock.style.setProperty("--size", (data.size || 31) + "px");
      tick();
      const controls = row();
      for (const [action, label] of [
        ["start", a.ms ? "Resume" : "Start"],
        ["pause", "Pause"],
        ["reset", "↺ Reset"],
      ]) {
        button(
          controls,
          label,
          () => send("timer", { action }),
          complete ||
            ready ||
            (action === "start"
              ? !!a.started
              : action === "pause"
                ? !a.started
                : false),
          action === (a.started ? "pause" : "start"),
        );
      }
    }
    const nav = row();
    button(nav, "‹ Prev", "prev", total < 2);
    button(nav, index + 1 + " / " + total + " ▾", "pick").className = "pick";
    button(nav, "Next ›", "next", total < 2);
    const line = row();
    line.classList.add("problem-heading");
    el("b", a?.problem.title || "No active problem", line);

    const reset = button(line, "", "reset");
    reset.className = "icon-button";
    reset.title = "Reset layout";
    reset.setAttribute("aria-label", "Reset layout");
    const split = el("span", "", reset);
    split.className = "split-icon";
    split.setAttribute("aria-hidden", "true");

    const more = button(line, "•••", () => {
      menuOpen = !menuOpen;
      menu.hidden = !menuOpen;
      more.setAttribute("aria-expanded", String(menuOpen));
    });
    more.disabled = false;
    more.className = "icon-button more-button";
    more.title = "Session options";
    more.setAttribute("aria-label", "Session options");
    more.setAttribute("aria-controls", "session-options");
    more.setAttribute("aria-expanded", String(menuOpen));
    const menu = el("div");
    menu.id = "session-options";
    menu.className = "session-options";
    menu.hidden = !menuOpen;
    const actionsGrid = el("div", "", menu);
    actionsGrid.className = "options-grid";
    for (const [label, id] of [
      ["Problem Explorer", "browse"],
      ["Export progress", "exportProgress"],
      ["Clear attempts…", "wipe"],
      ["Open editors", "open"],
      ["Layout", "layout"],
      ["History", "history"],
      ["Import…", "import"],
      ["Settings", "settings"],
    ]) {
      button(actionsGrid, label, id, !a && id === "open");
    }
    if (a) {
      const notes = textarea(menu, "Mistakes and corrections", a.notes);
      notes.className = "session-notes";
      notes.oninput = () => send("draft", { text: notes.value });
    }
    if (!a) {
      button(root, "Open problem", "open", false, true);
      button(
        root,
        data.codexConnected ? "Check Codex login" : "Connect Codex",
        "connectCodex",
      );
      if (error) el("pre", error).className = "error";
      if (busy) {
        el("small", busy + "…");
        stop(root);
      }
      root.scrollTop = previousScroll;
      return;
    }
    const status = row();
    el("small", "INTERVIEWER", status);
    if (provider !== "offline") {
      const toggle = button(
        status,
        strict ? "● Strict" : "○ Lenient",
        "toggle",
      );
      toggle.className = "mode";
      toggle.title = "Switch interviewer style";
      toggle.setAttribute("aria-pressed", String(strict));
      if (provider === "codex") {
        const check = button(
          status,
          data.codexConnected ? "✓" : "↗",
          "connectCodex",
        );
        check.className = "connection-icon";
        check.title = data.codexConnected
          ? "Codex connected · check login"
          : "Check Codex login";
        check.setAttribute("aria-label", check.title);
      }
    } else {
      const connect = button(status, "Connect Codex", "connectCodex");
      connect.className = "connection";
      connect.title = "Use the existing local Codex ChatGPT login";
    }
    const log = el("section");
    if (!a.messages.length)
      el(
        "article",
        "Take your time. Submit your approach when you’re ready.",
        log,
      );
    for (const text of a.messages) el("article", text, log);
    if (error) el("pre", error, log).className = "error";
    const info = el(
      "small",
      (a.concept
        ? "✓ Concept · " + Math.floor(a.conceptMs / 1000) + "s  •  "
        : "") +
        a.hints +
        " hints  •  " +
        (provider === "codex"
          ? data.codexConnected
            ? "Codex connected"
            : "Codex · not checked"
          : provider),
    );
    if (busy) {
      info.textContent = busy + "…";
      stop(root);
    }
    const actions = row();
    const blocked = provider === "offline" || complete || ready;
    button(actions, "Request hint", "hint", blocked);
    button(actions, "End session", "end");
    if (!ready && !complete) {
      const form = row();
      const text = textarea(
        form,
        provider === "offline" ? "Offline self-review" : "Message interviewer…",
        draft,
      );
      text.disabled = blocked || !!busy;
      text.oninput = () => (draft = text.value);
      function submit() {
        if (draft.trim()) {
          send("chat", { text: draft });
          draft = "";
        }
      }
      button(form, "➤", submit, blocked, true).title = "Send message";
      text.onkeydown = (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          submit();
        }
      };
    }
    button(
      root,
      ready
        ? "Start implementation"
        : complete
          ? "Next problem"
          : coding
            ? "Submit solution"
            : "Submit approach",
      ready ? "begin" : complete ? "next" : "submit",
      complete && total === 1,
      true,
    );
    log.scrollTop = log.scrollHeight;
    root.scrollTop = previousScroll;
  } else {
    if (!coding && !complete) {
      el("p", "Test cases open when implementation starts.");
      return;
    }
    if (a.onlineFile) {
      el("small", "LEETCODE · " + a.problem.title);
      if (!complete) {
        const bar = row();
        button(bar, "Test on LeetCode", "lcTest");
        button(bar, "Submit to LeetCode", "lcSubmit", false, true);
        button(bar, "Confirm accepted…", "accepted");
      }
      el(
        "p",
        a.runs.at(-1) ||
          "View the verdict in LeetCode, then confirm it here. Results are self-reported.",
      );
      return;
    }
    const controls = row();
    button(
      controls,
      (a.lang === "cpp" ? "C++" : "C#") + " ▾",
      "language",
      complete,
    ).className = "tiny";
    button(controls, "Run All", "run").className = "tiny run";
    stop(controls);
    button(controls, "Run selected", () => send("run", { index: selected }));
    button(controls, "Clear", "clear");
    if (error) el("pre", error).className = "error";
    const cases = a.problem.cases;
    if (!cases[selected]) selected = 0;
    const tabs = row();
    cases.forEach((t, i) =>
      button(
        tabs,
        (results[i] ? (results[i].pass ? "✓ " : "✗ ") : "") + "Case " + (i + 1),
        () => {
          selected = i;
          paint(data);
        },
        false,
        i === selected,
      ),
    );
    button(
      tabs,
      "+ Add case",
      () => {
        selected = cases.length;
        send("cases", { cases: [...cases, { input: "", expected: "" }] });
      },
      complete,
    );
    button(
      tabs,
      "Remove",
      () => {
        cases.splice(selected, 1);
        selected = 0;
        send("cases", { cases });
      },
      complete || cases.length < 2,
    );
    const fields = row();
    const t = cases[selected];
    const stats = el(
      "small",
      busy ||
        (!results.length
          ? a.solve
            ? "Solve(string input) → string"
            : a.problem.method
              ? "Method: " + a.problem.method + "(string) → int"
              : "Standard input / output"
          : results.filter((r) => r?.pass).length +
            " / " +
            results.filter(Boolean).length +
            " passed  ·  " +
            a.runs.at(-2)),
    );
    for (const k of ["input", "expected", "actual"]) {
      const col = el("div", "", fields);
      el("small", k.toUpperCase(), col);
      const n = textarea(
        col,
        k,
        k === "actual" ? (results[selected]?.actual ?? "") : t[k],
      );
      if (k === "actual") n.placeholder = "Awaiting run";
      n.readOnly = k === "actual" || complete;
      n.oninput = () => {
        t[k] = n.value;
        results.length = 0;
        stats.textContent = "Edited · run again";
        fields.lastElementChild.querySelector("textarea").value = "";
        Array.from(tabs.children)
          .slice(0, cases.length)
          .forEach((b, i) => (b.textContent = "Case " + (i + 1)));
        send("edit", { cases });
      };
    }
  }
}
window.addEventListener("message", (e) => paint(e.data));
send("ready");
