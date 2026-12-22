import * as v from "vscode";
import { Problem } from "./core";
const actions = [
  [
    "Online · LeetCode",
    "globe",
    [
      ["Search problems", "search", "search"],
      ["Random problem", "random", "shuffle"],
      ["Interview from active file", "online", "play"],
      ["Sign in via LeetCode extension", "login", "account"],
      ["Open leetcode.com", "web", "link-external"],
    ],
  ],
  [
    "Offline · JSON",
    "database",
    [
      ["Search bank", "pick", "search"],
      ["Import problems…", "import", "cloud-download"],
      ["Export bank…", "export", "save"],
      ["Export progress…", "exportProgress", "save"],
      ["Revision history", "history", "history"],
      ["Clear previous attempts…", "wipe", "trash"],
    ],
  ],
] as const;
export function explorer(list: () => Problem[], status: (i: number) => string) {
  const events = new v.EventEmitter<v.TreeItem | undefined>();
  function item(label: string, icon: string, action?: string, index?: number) {
    const n = new v.TreeItem(
      label,
      action
        ? v.TreeItemCollapsibleState.None
        : v.TreeItemCollapsibleState.Expanded,
    );
    n.iconPath = new v.ThemeIcon(icon);
    if (action)
      n.command = {
        command: "repeat." + action,
        title: label,
        arguments: [index],
      };
    return n;
  }
  const tree = v.window.registerTreeDataProvider<v.TreeItem>("repeat.library", {
    onDidChangeTreeData: events.event,
    getTreeItem: (x) => x,
    getChildren(parent) {
      if (!parent)
        return [
          ...actions.map(([label, icon]) => item(label, icon)),
          item("My problems (" + list().length + ")", "list-unordered"),
        ];
      const category = actions.find(([label]) => label === parent.label);
      if (category)
        return category[2].map(([label, id, icon]) => item(label, icon, id));
      return list().map((p, i) => {
        const s = status(i);
        const row = item(
          i + 1 + ". " + p.title,
          s === "Complete" ? "pass" : s ? "circle-filled" : "circle-outline",
          "select",
          i,
        );
        row.description = s;
        return row;
      });
    },
  });
  return {
    refresh: () => events.fire(undefined),
    dispose() {
      tree.dispose();
      events.dispose();
    },
  };
}
export async function companion(action: string, file?: v.Uri) {
  const extension = v.extensions.getExtension("LeetCode.vscode-leetcode");
  if (!extension) {
    const choice = await v.window.showInformationMessage(
      "Online commands need LeetCode by LeetCode OpenSource. Offline practice is available without it.",
      "View extension",
      "Open website",
    );
    if (choice === "View extension")
      await v.commands.executeCommand(
        "extension.open",
        "LeetCode.vscode-leetcode",
      );
    if (choice === "Open website")
      await v.env.openExternal(v.Uri.parse("https://leetcode.com/problemset/"));
    return false;
  }
  if (
    v.workspace.getConfiguration("leetcode").get("endpoint") === "leetcode-cn"
  )
    throw Error(
      "Switch the LeetCode extension endpoint to leetcode.com first.",
    );
  await extension.activate();
  const command = "leetcode." + action;
  if (!(await v.commands.getCommands()).includes(command))
    throw Error("LeetCode command unavailable: " + command);
  await v.commands.executeCommand(command, ...(file ? [file] : []));
  return true;
}
