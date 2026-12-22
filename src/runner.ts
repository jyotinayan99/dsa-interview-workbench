import { wrap } from "./templates";
import { spawn } from "node:child_process";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { tmpdir } from "node:os";
import { Attempt } from "./core";
export type Config = (k: string) => any;
export function stop(pid: number) {
  if (process.platform === "win32")
    spawn(
      path.join(process.env.SystemRoot!, "System32", "taskkill.exe"),
      ["/pid", String(pid), "/t", "/f"],
      { stdio: "ignore" },
    ).on("error", () => {});
  else
    try {
      process.kill(-pid, "SIGKILL");
    } catch {}
}
export function execute(
  cmd: string,
  args: string[],
  cwd: string,
  input: string,
  ms: number,
  signal: AbortSignal,
) {
  signal.throwIfAborted();
  return new Promise<string>((resolve, reject) => {
    const env = Object.fromEntries(
      Object.entries(process.env).filter(([k]) =>
        /^(path|home|temp|tmp|systemroot|userprofile|appdata|localappdata|programfiles.*|dotnet_root|lang|windir|comspec|pathext)$/i.test(
          k,
        ),
      ),
    );
    const p = spawn(cmd, args, {
      cwd,
      env,
      detached: process.platform !== "win32",
      windowsHide: true,
    });
    let out = "",
      err = "",
      failure = "";
    function fail(reason: string) {
      failure = reason;
      if (p.pid) stop(p.pid);
    }
    const cancel = () => fail("Stopped");
    signal.addEventListener("abort", cancel);
    const timeout = setTimeout(() => fail("Time limit exceeded"), ms);
    p.stdout.setEncoding("utf8");
    p.stderr.setEncoding("utf8");
    function check() {
      if (out.length + err.length > 65536 && !failure)
        fail("Output limit exceeded");
    }
    p.stdout.on("data", (s) => {
      if (!failure) out += s;
      check();
    });
    p.stderr.on("data", (s) => {
      if (!failure) err += s;
      check();
    });
    p.stdin.on("error", () => {});
    p.stdin.end(input);
    p.on("error", (e) => (failure = e.message));
    p.on("close", (code) => {
      clearTimeout(timeout);
      signal.removeEventListener("abort", cancel);
      if (failure || code !== 0)
        reject(Error(failure || err || out || "Exit " + code));
      else resolve(out);
    });
  });
}
export async function run(
  a: Attempt,
  source: string,
  c: Config,
  signal: AbortSignal,
) {
  const dir = await fs.mkdtemp(path.join(tmpdir(), "repeat-"));
  try {
    let exe = path.join(
        dir,
        process.platform === "win32" ? "answer.exe" : "answer",
      ),
      args: string[] = [];
    source = wrap(a, source);
    if (a.lang === "cpp") {
      await fs.writeFile(path.join(dir, "main.cpp"), source);
      await execute(
        c("cpp"),
        [...c("flags"), "main.cpp", "-o", exe],
        dir,
        "",
        60000,
        signal,
      );
    } else {
      const target = c("target");
      if (!/^net\d+\.\d+$/.test(target)) throw Error("Invalid .NET target");
      await fs.writeFile(path.join(dir, "Program.cs"), source);
      await fs.writeFile(
        path.join(dir, "Answer.csproj"),
        '<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>' +
          target +
          "</TargetFramework><ImplicitUsings>enable</ImplicitUsings><UseAppHost>false</UseAppHost><NuGetAudit>false</NuGetAudit></PropertyGroup></Project>",
      );
      exe = c("dotnet");
      await execute(
        exe,
        ["build", "Answer.csproj", "-o", "build", "--disable-build-servers"],
        dir,
        "",
        90000,
        signal,
      );
      args = [path.join(dir, "build", "Answer.dll")];
    }
    let results = [];
    for (const t of a.problem.cases) {
      const actual = await execute(
        exe,
        args,
        dir,
        t.input + "\n",
        c("timeout") * 1000,
        signal,
      );
      results.push({
        actual,
        pass:
          actual.replace(/\r/g, "").trimEnd() ===
          t.expected.replace(/\r/g, "").trimEnd(),
      });
    }
    return results;
  } finally {
    await fs.rm(dir, { recursive: true, force: true, maxRetries: 3 });
  }
}
