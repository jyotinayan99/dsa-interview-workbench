const { test } = require("node:test");
const assert = require("node:assert/strict");
const { runCodexProtocol, resolveCodex } = require("../out/codex");
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");

function launch(mode, input, signal = AbortSignal.timeout(5000)) {
  const script = `
  const lines=require("node:readline").createInterface({input:process.stdin});
  const send=x=>console.log(JSON.stringify(x));
  const mode=${JSON.stringify(mode)};
  lines.on("line", line=>{
    const m=JSON.parse(line);
    const reply=result=>send({id:m.id,result});
    if(m.method==="initialize")reply({userAgent:"fake"});
    if(m.method==="account/read"){
      if(m.params.refreshToken!==false)process.exit(1);
      if(mode==="timeout")return;
      reply({account: mode==="signedout"?null:mode==="api"?{type:"apiKey"}:{type:"chatgpt",email:"fake@example.invalid",planType:"plus"}});
    }
    if(m.method==="thread/start"){
      if(mode!=="review"&&mode!=="approval")process.exit(1);
      if(m.params.ephemeral!==true||m.params.sandbox!=="read-only"||m.params.approvalPolicy!=="never")process.exit(1);
      reply({thread:{id:"thread"}});
    }
    if(m.method==="turn/start"){
      if(m.params.threadId!=="thread"||m.params.input[0].text!=="candidate"||!m.params.outputSchema)process.exit(1);
      reply({});
      if(mode==="approval"){send({id:100,method:"item/commandExecution/requestApproval",params:{}});return;}
      send({method:"item/completed",params:{threadId:"other-thread",item:{type:"agentMessage",text:"ignored"}}});
      send({method:"item/completed",params:{threadId:"thread",item:{type:"agentMessage",text:JSON.stringify({verdict:"clear",feedback:"Good."})}}});
      send({method:"turn/completed",params:{threadId:"thread",turn:{status:"completed"}}});
    }
  });`;
  return runCodexProtocol(process.execPath, ["-e", script], signal, input);
}
test("Codex account read without starting review", async () => {
  assert.deepEqual(await launch("account"), {
    type: "chatgpt",
    email: "fake@example.invalid",
    planType: "plus",
  });
});
test("Codex reviewer uses read-only ephemeral thread and structured output", async () => {
  assert.deepEqual(JSON.parse(await launch("review", "candidate")), {
    verdict: "clear",
    feedback: "Good.",
  });
});
test("Codex avoids API fallback, signed-out reviews and approvals", async () => {
  await assert.rejects(launch("api", "candidate"), /not using a ChatGPT login/);
  await assert.rejects(launch("signedout", "candidate"), /signed out/);
  await assert.rejects(launch("approval", "candidate"), /unsupported approval/);
});
test("Codex check can be cancelled", async () => {
  await assert.rejects(
    launch("timeout", undefined, AbortSignal.timeout(200)),
    /cancelled or timed out/,
  );
});
test("native Codex discovery prioritizes installed official extension", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "repeat-bin-"));
  t.after(() => fs.rmSync(dir, { force: true, recursive: true }));
  const exe = path.join(
    dir,
    "bin",
    process.platform === "win32" ? "codex.exe" : "codex",
  );
  fs.mkdirSync(path.dirname(exe));
  fs.writeFileSync(exe, "");
  assert.equal(resolveCodex("codex", dir), exe);
  assert.throws(() => resolveCodex("codex.cmd"), /native/);
});
