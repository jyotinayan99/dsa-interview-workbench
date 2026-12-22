# DSA Repeat 0.5.0

## Connect your existing Codex login

1. Install the official OpenAI Codex VS Code extension and sign in with your ChatGPT account. Keep the official chat wherever you like.
2. Open your dedicated practice folder, then click **Connect Codex** in the DSA Repeat interviewer header (or run **DSA Repeat: Connect Codex**).
3. DSA Repeat detects the native Codex executable from the installed extension or PATH. It checks `account/read` using the supported local Codex app-server protocol and shows the account/plan returned by Codex. A successful check selects the Codex reviewer for this workspace. No API key is required.
4. Submit your approach or request a hint as before. Each review starts a separate ephemeral Codex thread using the same cached login. This does not attach to the official chat's conversation history. Reviews consume the account's applicable Codex allowance; they are not unlimited.
5. If discovery fails, install the official CLI or set `repeat.codex` to its native executable (Windows: codex.exe, not a .cmd shim). Check `codex login status` and, if needed, run `codex login` and choose ChatGPT sign-in. Use the same OS user, Codex home and credential store for both clients. Then retry Connect Codex. Remote/WSL and native Windows extension hosts may use different caches. To return to offline, set `repeat.provider` to offline in Workspace Settings.

OpenAI documents [shared CLI/IDE authentication](https://developers.openai.com/codex/auth/) and the [app-server account/review protocol](https://developers.openai.com/codex/app-server/). Binary discovery inside the official extension is best-effort, not a guaranteed extension-to-extension API. This is a local personal-workspace integration, not a hosted OAuth application. Authentication is managed by Codex, and DSA Repeat never reads or copies auth tokens. The login check does not start an AI turn. Actual Windows sign-in and live review must be verified on your machine.

## Import text and use Codex for bulk imports

- Open **Import… → Paste or type problem text…** or run **DSA Repeat: Paste or Type Problem Text**. Paste title, statement and examples or a JSON array, review the count, choose Add to bank / Add and solve / Replace bank. For several plain-text problems, use a line containing `=== PROBLEM ===` between them. Check extracted examples before running; unusual formatting is best handled by JSON.
- Run **DSA Repeat: Install Import Agent Guide** from the Command Palette to copy AGENTS.md and the AGENTS folder into your practice workspace without overwriting existing files. The source repository also contains these documents and the JSON Schema.
- Tell Codex: "Read AGENTS/PROBLEM_BANK.md and the schema. Convert the text I give you into import-problems.json, only new problem entries, no solutions or hints." Import the resulting file using Add to bank. This preserves the existing bank and attempts. Import does not automatically deduplicate. The agent instructions describe append and replacement explicitly.

## Review build — online and offline

Open **DSA Repeat: Open Problem Explorer** or use the new books icon. The original activity bar view remains the timer and interviewer. Use a trusted, dedicated folder. Existing installations retain the same extension ID.

### Offline JSON

Import a bank or use the bundled problems. Select a row under My problems to start/resume. Export saves the bank's original problem statements, examples and supported method names only. Attempt-specific edits, linked files, progress, notes and chats stay local. Load that file with Import → Import file → Replace bank or Add to bank. For fully offline use keep repeat.provider set to offline.

### LeetCode

Online search, random selection, sign-in, test and submit use the optional [LeetCode extension](https://marketplace.visualstudio.com/items?itemName=LeetCode.vscode-leetcode). No upstream implementation is bundled. Choose the leetcode.com endpoint and disable endpoint translation. Third-party UI, authentication and network compatibility are outside DSA Repeat's control. The website shortcut also works independently.

1. Use Search problems or the companion's explorer. Generate a fresh C# or C++ problem file with the standard @lc app=leetcode id=... lang=... marker. Avoid files containing old solutions.
2. Copy the problem statement with its title on the first line, or have a matching JSON problem loaded. Focus the generated file, then click Interview from active file. Choose the statement source. This manual link avoids reading a third-party webview. Use a new attempt. A clipboard import adds the statement to your offline bank.
3. Submit your approach as usual. Start implementation opens the linked file. The complete linked source is shared for implementation review if you enable AI and consent. Online files use the companion's templates and judge, not the local driver.
4. In DSA Tests, choose Test or Submit. Each action needs confirmation and saves the linked file. Check the result in LeetCode, then confirm acceptance in DSA Tests. This is self-reported and tied to the exact code version. Submit solution in the interview sidebar for final review. No automatic account sync or verdict retrieval.

### Export progress

Use the **Export progress** button in the centered session options grid, the Offline → Export progress item in Problem Explorer, or the **DSA Repeat: Export Progress as JSON** command. Choose a location in the Save dialog (Downloads by default if present). The result is a readable snapshot of the existing workspace sessions.json state: problem bank, active attempt, paused and archived attempts, timer counters and start timestamps, hints, notes, chats, recorded verdicts, execution summaries and submitted approach/code snapshots. The export timestamp makes it possible to calculate a running timer's elapsed time at export. The export does not pause or reset your session. No API keys or settings are read for export. Notes, submitted code and linked LeetCode paths can contain private information, so review before sharing or committing. This export is for analysis or keeping a copy of progress; it is not a problem bank import file or a complete backup of unsubmitted editor contents. Use Export bank for offline JSON problem imports.

### Clear previous attempts

The explorer and the interview menu offer workspace-only cleanup. Export progress first if you want to retain a readable copy of your attempt history. Both choices discard current, paused and archived attempts, chat, notes, review snapshots and timers after confirmation. Keep files by default, or select generated files as well to request Trash for tracked Approach.md, Solution.cs and Solution.cpp files. Save dirty tabs first. The second choice includes your written solutions. Back up important code before using it. Unknown files, linked online documents, settings, credentials and bank are preserved. Empty directories may remain. After progress-only cleanup the remaining files are no longer tracked. Manually exported JSON and previously opened history copies are independent.



Personal interview practice in desktop VS Code 1.100+. Local execution, per-workspace JSON history, split editors and optional AI review. Preview version for trusted local folders only.

## Install and try it on Windows

1. In a separate VS Code profile use **Extensions: Install from VSIX** and select the packaged VSIX. Open an empty, trusted local practice folder. Use one folder per window. Do not use the extension source or an existing solutions repository as the practice folder.
2. Run **DSA Repeat: Open Workbench**. Use the left sidebar clock and Prev / searchable number / Next. Use the ••• button beside the title for settings, notes, history, import and layout. Moving between problems pauses unfinished attempts and saves their active documents. End session archives the attempt.
3. **Interview** opens a read-only plain-text statement and an editable Approach.md side by side. Compact uses one group. Click the small split-layout icon next to the problem title to restore the two columns. VS Code controls actual widths and view placement. Set "repeat.startup": true in the practice workspace settings to open the active session automatically. Startup is opt-in. Upgrading converts Extended to Interview. Use Reset layout once if VS Code retains a previous third group.
4. Click Start, write your approach and click Submit approach, use the editor title action, or press Ctrl+Alt+Enter (macOS Cmd+Alt+Enter). This submits the current editor buffer including unsaved changes and pauses the clock. Chat and hint requests leave the timer running. Offline mode asks you to self-assess. After clearance, choose Start implementation. The first selection asks for C# or C++ and remembers it. Set repeat.language to ask, last, cs or cpp. The solution replaces the approach as the active tab. Change language from DSA Tests to keep separate files in the same attempt. The implementation timer starts after language selection. Use Run All before submitting. Run selected alone cannot clear the attempt. Under •••, History shows archived and current submissions including code. Timers count wall time while closed unless paused.
5. Smoke test the first exercise. Read whitespace-separated integers from stdin and print the sum. Check that 2 3 4 gives 9 and -2 2 gives 0. Change an expectation, rerun and verify failure. Restore it and rerun. Repeat in both languages. Test Stop with a long-running program. Reopen the folder and verify progress. Running timers include time while closed.
6. Use Import for a JSON array matching bank.json. Import accepts title, statement, string input/expected pairs and optional method. The bundled Decode Ways example uses "method": "NumDecodings" to generate a Solution class and local driver for a single raw string argument returning int. Omit quotes around the test input. Existing banks retain console mode until reimported. Back up existing practice files before switching banks. Import archives the active attempt. Avoid spoilers in imported fields. No account or LeetCode scraping required.

## Local tools

Set user preferences under DSA Repeat. Tool settings have machine scope. Use executable names on PATH or absolute paths without surrounding quotes. Example settings.json fragment:

~~~json
{
  "repeat.cpp": "C:\\msys64\\ucrt64\\bin\\g++.exe",
  "repeat.flags": ["-std=c++20", "-O2"],
  "repeat.dotnet": "C:\\Program Files\\dotnet\\dotnet.exe",
  "repeat.target": "net8.0",
  "repeat.timeout": 5
}
~~~

Install GCC or Clang with GCC-compatible arguments, or the .NET SDK with matching targeting pack. Keep compiler runtime DLLs on PATH. No MSVC cl.exe or shell snippets. Custom native wrapper executables may implement the same argument contract. Each run builds a temporary standalone console program. Named string-to-int methods and the general string-to-string Solve driver are supported. No external projects, Python or Java in this release. Adjust repeat.timerSize (31px maximum by default) or VS Code zoom if necessary. Each case gets a final newline. Comparison ignores carriage returns and trailing whitespace. Build timeout 60s C++ or 90s .NET. Output capped around 64K characters. Failures abort the remaining cases. Processes are local and **not sandboxed**. Only run your own trusted code. Timeout and Stop are best effort.

## AI and privacy

Default repeat.provider is offline. No automatic paid fallback. The first AI submission asks permission per provider and workspace. Only the current stage document, statement, cases, recent messages and action are supplied by this extension. Never place secrets or reference answers in these. Strict mode shows only validated verdict labels and fixed follow-up prompts except on explicit hints. Coaching mode shows model text. Hints and AI decisions can be wrong or reveal more than intended.

- codex uses a locally installed, authenticated Codex app-server executable via stdio. Use Connect Codex after signing in to the official extension. Set repeat.codex to the native binary if needed (on Windows use codex.exe, not an npm .cmd shim). Uses a fresh ephemeral read-only thread per request in an empty temporary folder, disables shell, unified execution, multi-agent, plugins and web search and rejects approval requests. Requires compatible CLI flags and protocol. User-level Codex configuration, skills, plugins and MCP may supply other context. Use a clean, dedicated configuration without integrations. Read-only does not guarantee file isolation. For stronger separation use the tool-free API option. ChatGPT account allowance applies. Non-ChatGPT authentication is rejected in Codex mode; choose the separate API provider for API billing.
- api uses the OpenAI Responses API with structured output, no tools and store=false. Separate API billing applies. Set repeat.model to an available compatible model. Use **DSA Repeat: Store or Clear AI Key** (VS Code SecretStorage), environment OPENAI_API_KEY or a plain unquoted OPENAI_API_KEY=value line in the practice folder .env, in that priority order. Copy .env.template if needed. The .env file does not configure Codex CLI.
- Both providers wait for a completed response. No streaming. A rejected request or timeout leaves the stage pending. Stop cancels pending work. Review the current provider policies before sending private code.

## Repository and data

The included .gitignore protects this source tree only. Add .env, .env.*, secrets/ and .dsa-repeat/ to any separate practice repository before creating secrets. Prefer SecretStorage. Never commit keys. Generated files live under .dsa-repeat/<attempt-id> in the practice folder. Session JSON lives in the extension workspace storage directory as sessions.json, unencrypted. Keep a single window per practice folder. Clearing workspace storage removes progress. Keep backups.

## Development

Node 24 and npm. Run npm ci, npm test and npm run package. F5 launches the Extension Development Host after npm run build. Tests skip absent compilers. TEST_TARGET overrides the test target. The repository includes a Linux CI workflow. The VSIX ships compiled scripts, UI assets, README, manifest, example bank and import agent guide. Use a personal publisher ID and choose a license before public distribution. This preview makes no license grant. No Marketplace publishing credentials included.


## 0.3.0 workflow

Use the small **Reset layout** icon next to the problem title after upgrading to move the approach and solution left and the read-only problem right. This saves and reopens the active attempt's editors. Use a dedicated workspace.

Choose **Import…** from the session menu. Select a bank file, a saved GraphQL JSON response with data.question.title and content, text selected in an editor, or a clipboard copy of a problem you have permission to use. Plain text needs a title on the first line. Recognizable single-line or multiline Input: and Output: pairs become editable examples. Check examples manually, especially multiline cases and named arguments. If extraction fails, fill in the empty case. No automated LeetCode access, private tests or submissions. Use Add and solve to open the first new problem immediately. Append keeps existing progress. Replace archives attempts.

For new implementations, repeat.execution defaults to auto. API or Codex configuration selects Solution.Solve(string input) returning a string, with a local driver. Input is a complete case exactly as entered, including any labels, quotes and embedded newlines. Return the exact expected text. This does not infer per-problem array or tree signatures. Use solve to get the same template offline, console for standard I/O, or ask for a dropdown. An explicit bank method takes priority. Existing implementations keep their template.

With a configured provider, the Interviewer mode button toggles a workspace override. Strict filters unsolicited feedback. Lenient displays model feedback. Both still require explicit hints. This control does not check login or incur any background usage.
