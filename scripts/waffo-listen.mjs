#!/usr/bin/env node

import { spawn } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const cwd = process.cwd();
const envPath = resolve(cwd, ".env.local");
const pemPath = resolve(cwd, "listener-public.pem");

function readEnvFile(filePath) {
  if (!existsSync(filePath)) return {};
  const result = {};
  for (const rawLine of readFileSync(filePath, "utf8").split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    const value = line
      .slice(eq + 1)
      .trim()
      .replace(/^["']|["']$/g, "");
    result[key] = value;
  }
  return result;
}

const localEnv = readEnvFile(envPath);
const storeId = process.env.WAFFO_STORE_ID || localEnv.WAFFO_STORE_ID || "";
const port = process.env.PORT || "3000";
const forwardUrl =
  process.env.WAFFO_FORWARD_URL ||
  `http://localhost:${port}/api/webhooks/waffo`;

if (!storeId) {
  console.error(
    "[waffo:listen] 未找到 WAFFO_STORE_ID，请先在 .env.local 中配置。",
  );
  process.exit(1);
}

console.log(`[waffo:listen] 启动本地 Webhook 监听`);
console.log(`  Store ID   : ${storeId}`);
console.log(`  Forward To : ${forwardUrl}`);
console.log(`  Events     : order.completed,refund.succeeded\n`);

const child = spawn(
  "pancake",
  [
    "listen",
    "--store-id",
    storeId,
    "--forward-to",
    forwardUrl,
    "--events",
    "order.completed,refund.succeeded",
    "--json",
  ],
  {
    cwd,
    stdio: ["inherit", "pipe", "inherit"],
    env: { ...process.env },
  },
);

let cleaned = false;
function cleanupPem() {
  if (cleaned) return;
  cleaned = true;
  if (existsSync(pemPath)) {
    try {
      rmSync(pemPath);
      console.log("\n[waffo:listen] 已清理临时 listener-public.pem");
    } catch {
      // 忽略清理异常
    }
  }
}

let buffer = "";
child.stdout.setEncoding("utf8");
child.stdout.on("data", (chunk) => {
  buffer += chunk;
  const lines = buffer.split("\n");
  buffer = lines.pop() ?? "";

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    try {
      const record = JSON.parse(line);
      const data = record.data ?? record;

      if (data?.type === "ready") {
        const pem =
          typeof data.signingPublicKey === "string"
            ? data.signingPublicKey.trim()
            : "";
        if (pem) {
          writeFileSync(pemPath, `${pem}\n`, { mode: 0o600 });
          console.log(
            `[waffo:listen] ✅ 监听就绪 (protocol ${data.listenerProtocol ?? "?"})，会话公钥已自动写入 listener-public.pem`,
          );
          console.log(
            "[waffo:listen] 现在可以直接在浏览器中点「立即充值」并使用测试卡 4576 7500 0000 0110 完成测试支付。\n",
          );
        } else {
          console.warn(
            "[waffo:listen] ⚠️ ready 事件未返回 signingPublicKey，请检查 @waffo/pancake-cli 版本。",
          );
        }
        continue;
      }

      if (data?.eventType || data?.type === "delivery") {
        const status = data.statusCode ?? data.status ?? "-";
        const eventType = data.eventType ?? data.event ?? "event";
        const eventId = data.eventId ?? data.recordId ?? "";
        console.log(
          `[waffo:listen] ⇢ ${eventType} ${eventId ? `(${eventId})` : ""} → HTTP ${status}`,
        );
        continue;
      }

      if (record?.error) {
        console.error(
          `[waffo:listen] ❌ ${record.error.message ?? JSON.stringify(record.error)}`,
        );
        continue;
      }

      console.log(`[waffo:listen] ${line}`);
    } catch {
      console.log(line);
    }
  }
});

child.on("error", (err) => {
  console.error(
    `[waffo:listen] 启动 pancake 失败：${err.message}（请确认已安装 @waffo/pancake-cli 并先执行 pancake login）`,
  );
  cleanupPem();
  process.exit(1);
});

child.on("exit", (code) => {
  cleanupPem();
  process.exit(code ?? 0);
});

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    child.kill(sig);
    cleanupPem();
  });
}
