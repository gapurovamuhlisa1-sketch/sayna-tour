// Sayt internetga joylangandan keyin BIR MARTA ishga tushiring:
//   node scripts/telegram-webhook.mjs https://saynatour.uz
// Telegram "✅ Sotib oldi" tugmasi bosilganini saytga yubora boshlaydi.
import { readFileSync } from "fs";

const env = readFileSync(".env.local", "utf8");
const get = (k) => (env.match(new RegExp(`^${k}=(.*)$`, "m")) || [])[1]?.trim();

const token = get("TELEGRAM_BOT_TOKEN");
const secret = get("TELEGRAM_WEBHOOK_SECRET");
const site = (process.argv[2] || get("NEXT_PUBLIC_SITE_URL") || "").replace(/\/$/, "");

if (!token || !secret || !site.startsWith("https://")) {
  console.log("Kerak: TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET (.env.local) va https:// bilan sayt manzili.");
  process.exit(1);
}

const url = `${site}/api/telegram/webhook`;
const res = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ url, secret_token: secret, allowed_updates: ["message", "callback_query"] }),
}).then((r) => r.json());

console.log(res.ok ? `✅ Webhook ulandi: ${url}` : `❌ Xato: ${res.description}`);
