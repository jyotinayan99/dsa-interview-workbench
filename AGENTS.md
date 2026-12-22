# Workbench engineering

This directory contains the VS Code extension project. Keep preparation files and the user's solutions untouched. Keep offline practice independent of any AI provider or specific SDK.

- Keep the session reducer, clock, storage and judge independent of VS Code and Codex.
- Treat problem imports, model responses and webview events as untrusted data. Never run imported commands or pass credentials to views.
- In strict mode allow only approved inputs and locally rendered interview responses. Fail closed when isolation cannot be established.
- Run offline tests by default. Keep live account tests explicit and separate from CI. Never silently switch billing methods.
- Update ROADMAP.md, STATUS.md and INSTALL.md with verified changes. Record the tested CLI version and Windows smoke test results before packaging.

