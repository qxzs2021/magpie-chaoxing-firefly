import test from "node:test";
import assert from "node:assert/strict";
import ChaoxingFireflyPlugin, { ChaoxingFireflyPlugin as NamedPlugin } from "../index.mjs";

function makeCtx() {
  const saved = [];
  return {
    saved,
    ctx: {
      client: {
        auth: {
          async set(payload) {
            saved.push(payload);
            return {};
          },
        },
      },
      magpie: {
        option() {
          return undefined;
        },
      },
    },
  };
}

test("default and named exports reference the same plugin function", () => {
  assert.equal(typeof ChaoxingFireflyPlugin, "function");
  assert.equal(ChaoxingFireflyPlugin, NamedPlugin);
});

test("config hook declares provider 学习通萤火虫对话AI and firefly model", async () => {
  const { ctx } = makeCtx();
  const hooks = await ChaoxingFireflyPlugin(ctx);
  const cfg = { provider: { "chaoxing-firefly": { name: "custom-old-name" } } };
  await hooks.config(cfg);
  assert.equal(cfg.provider["chaoxing-firefly"].name, "学习通萤火虫对话AI");
  assert.ok(cfg.provider["chaoxing-firefly"].models.firefly);
  assert.equal(cfg.provider["chaoxing-firefly"].models.firefly.name, "豆包 Seed 2.0 mini");
});

test("auth hook exposes password and cookie login methods", async () => {
  const { ctx } = makeCtx();
  const hooks = await ChaoxingFireflyPlugin(ctx);
  assert.equal(hooks.auth.provider, "chaoxing-firefly");
  assert.equal(hooks.auth.methods.length, 2);
  assert.equal(hooks.auth.methods[0].label, "账号密码登录（自动续期）");
  const pwPrompt = hooks.auth.methods[0].prompts.find((p) => p.key === "password");
  assert.ok(pwPrompt);
  assert.equal(pwPrompt.type, "password");
  assert.equal(typeof hooks.auth.refresh, "function");
  assert.equal(typeof hooks.auth.usage, "function");
  assert.equal(typeof hooks.auth.loader, "function");
});

test("provider.models returns static firefly model without network", async () => {
  const { ctx } = makeCtx();
  const hooks = await ChaoxingFireflyPlugin(ctx);
  const models = await hooks.provider.models({ models: {} }, { auth: null });
  assert.ok(models.firefly);
  assert.equal(models.firefly.name, "豆包 Seed 2.0 mini");
  assert.deepEqual(models.firefly.modalities.input, ["text", "image"]);
  assert.equal(models.firefly.attachment, true);
  assert.equal(models.firefly.tool_call, true);
});

test("password login rejects empty username/password without network", async () => {
  const { ctx } = makeCtx();
  const hooks = await ChaoxingFireflyPlugin(ctx);
  const res = await hooks.auth.methods[0].authorize({ username: "", password: "" });
  assert.equal(res.type, "failed");
  assert.ok(String(res.error).includes("不能为空"));
});
