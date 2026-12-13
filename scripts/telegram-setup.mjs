// Telegram botni tekshiradi va TELEGRAM_CHAT_ID ni avtomatik topib .env.local ga yozadi.
// Ishga tushirish: node scripts/telegram-setup.mjs
import { readFileSync, writeFileSync } from "fs";

const ENV = ".env.local";
let env = readFileSync(ENV, "utf8");
const get = (k) => (env.match(new RegExp(`^${k}=(.*)$`, "m")) || [])[1]?.trim();

const token = get("TELEGRAM_BOT_TOKEN");
let chatId = get("TELEGRAM_CHAT_ID");
if (!token || token.startsWith("1234567890")) {
  console.log("⚠️  TELEGRAM_BOT_TOKEN .env.local da yo'q — o'tkazib yuborildi.");
  process.exit(0);
}
const api = (m, body) =>
  fetch(`https://api.telegram.org/bot${token}/${m}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body || {}),
  }).then((r) => r.json());

const me = await api("getMe").catch(() => null);
if (!me?.ok) {
  console.log("❌ Bot tokeni ishlamadi:", me?.description || "internet yo'q");
  process.exit(0);
}
console.log(`✅ Bot ulandi: @${me.result.username}`);

if (!chatId || chatId === "auto" || chatId === "123456789") {
  const up = await api("getUpdates", { limit: 100 });
  const chats = (up.result || [])
    .map((u) => u.message?.chat || u.my_chat_member?.chat || u.channel_post?.chat)
    .filter(Boolean);
  const chat = chats.reverse()[0];
  if (!chat) {
    console.log("⚠️  Chat topilmadi. Telegram'da botga /start yozing va qayta ishga tushiring.");
    process.exit(0);
  }
  chatId = String(chat.id);
  env = env.replace(/^TELEGRAM_CHAT_ID=.*$/m, `TELEGRAM_CHAT_ID=${chatId}`);
  writeFileSync(ENV, env);
  console.log(`✅ Arizalar shu chatga keladi: ${chat.title || chat.first_name || chat.id} (${chatId})`);
  await api("sendMessage", {
    chat_id: chatId,
    text: "✅ Sayna Tour sayti ulandi. Saytdan kelgan arizalar shu yerga tushadi.",
  });
}
