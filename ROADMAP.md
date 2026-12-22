# DSA Interview Workbench

Target Windows desktop VS Code with a local TypeScript extension host. Use an opt-in profile and a dedicated practice folder outside the preparation repository. No global layout changes, external backend or dependency on the Codex extension UI.

## Optional integrations

Offline practice is the default. Never initialize a provider or require credentials in this mode. Allow self-review at each phase and label it separately from AI review. An unavailable provider must not prevent local practice. Never switch providers silently.

Expose a versioned registration API to explicitly trusted companion extensions. See src/contracts.ts for draft boundaries. Providers may implement browser sign-in, enterprise SSO, API keys or local inference. Use VS Code authentication sessions or SecretStorage. Keep credentials out of workspace settings and prompts. Show the provider and data scope before sending submissions. Treat provider results as untrusted. Restrict strict mode to verified adapters.

Runners declare a language ID and probe a user-selected SDK executable. Support interpreted and compiled languages. Keep SDK paths machine-local. Validate timeouts, output limits, cancellation and missing SDK behavior with a third-party test runner. Never source executable commands from imported problems.

## Milestones and exit tests

1. **Integrated Codex probe.** One command and a small interview view launch a pinned standalone Codex app-server over private stdio. Initialize, check account and usage, submit a synthetic approach, receive streamed events, validate a structured verdict, interrupt, restart and resume. Test expired login, malformed responses and process exit. Generate protocol types against the tested version. Keep live tests opt-in.
2. **Session core.** Implement a pure event reducer with injected clock and versioned JSON snapshots in extension storage. Test restart, atomic replacement, backup recovery, duplicate events, stale verdicts and independent timing with a fake clock.
3. **Problem and editor workflow.** Import a small licensed [Library Checker](https://github.com/yosupo06/library-checker-problems) subset as inert JSON with attribution, source IDs, statements, constraints and reviewed fixed input/output pairs. Exclude generators, checkers and solutions. Accept compatible local packs. Support optional history imports with namespaced IDs. Test invalid packs, path traversal and repeat imports.
4. **Local judge.** Run trusted user programs via MSVC and dotnet adapters with fixed arguments and isolated build directories. Test both languages for pass, mismatch, compile failure, crash, timeout, excessive output and Stop including descendant cleanup. Start with stdin/stdout and deterministic comparisons. Defer function harnesses and special judges.
5. **Full interview and release.** Integrate strict and mentoring policies, test review, revision scheduling and attempt history. Run Extension Development Host tests and install a local VSIX in a clean profile. Verify native language services, debug breakpoints, simultaneous views, reload recovery and unchanged default settings.

## Isolation gate for milestone 1

Use a dedicated Codex home and empty working directory outside the repository. Check instruction sources, inherited configuration, tools, skills, memory, MCP, web access and command/file permissions. Deny approval requests. Read-only access alone still permits reads. Test synthetic secret markers in sibling files, prior threads and imported material, plus prompts requesting code and hints. Require demonstrable capability restrictions alongside adversarial tests. Block strict mode if the installed protocol cannot enforce them.

Only send the public statement, current attempt conversation and explicitly submitted material for the active phase. Never attach reference files or hidden fixtures. Scope each thread to one attempt. Buffer strict responses and map validated enums to fixed local questions or verdicts. Never display raw strict deltas or errors. Reject unknown fields. Model output cannot directly execute commands, write files or change state.

## MVP behavior

Use a TreeView navigator and interviewer WebviewView in the same sidebar, native Markdown and source editors, status bar clock and a bottom panel WebviewView for stdin, expected/actual output, Run and Stop. Let the user move views. Disable execution and Codex in untrusted workspaces.

Start, pause, resume and reset affect the active phase clock. Approach submission freezes reasoning time. Clearance unlocks implementation and starts its clock. Implementation submission freezes coding time and judges the submitted snapshot. Exclude review latency. Return failed submissions to the same phase paused. Practice runs never submit. Reset preserves previous submissions. On restart restore paused.

Require separate conceptual approval and implementation approval. The latter requires a matching source snapshot, passing required tests and a valid code review. Record attempts, assistance, mistakes, timings, results, transcript and revision outcomes locally. Keep assisted work distinct from independent clearance.

