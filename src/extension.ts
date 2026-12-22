import * as vscode from 'vscode';
import { Timer } from './timer';

export function activate(context: vscode.ExtensionContext) {
  const timer = new Timer();
  const item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left);
  item.command = 'dsaInterview.toggle';
  const render = () => {
    item.text = `$(watch) DSA ${timer.display} ${timer.running ? '$(debug-pause)' : '$(play)'}`;
    item.tooltip = timer.running ? 'Pause practice' : 'Start or resume practice';
    item.show();
  };
  const tick = setInterval(() => { if (timer.running) render(); }, 500);
  context.subscriptions.push(item, { dispose: () => clearInterval(tick) },
    vscode.commands.registerCommand('dsaInterview.toggle', () => { timer.toggle(); render(); }),
    vscode.commands.registerCommand('dsaInterview.reset', () => { timer.reset(); render(); })
  );
}
