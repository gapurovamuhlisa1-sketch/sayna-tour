import "server-only";
import { createHash } from "crypto";

/** Webhook maxfiy kaliti: alohida berilmasa, bot tokenidan avtomatik hosil qilinadi */
export function webhookSecret(): string | undefined {
  if (process.env.TELEGRAM_WEBHOOK_SECRET) return process.env.TELEGRAM_WEBHOOK_SECRET;
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return undefined;
  return createHash("sha256").update("sayna-webhook:" + token).digest("hex").slice(0, 48);
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Telegram Bot API chaqiruvi */
export async function tg<T = unknown>(method: string, body: Record<string, unknown>): Promise<T> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN .env.local da yo'q");
  // Tarmoq uzilsa (ECONNRESET va h.k.) 3 martagacha qayta urinamiz — ariza yo'qolmasin
  let res: Response | undefined;
  for (let attempt = 0; ; attempt++) {
    try {
      res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });
      if (res.status >= 500 && attempt < 3) throw new Error(`Telegram ${res.status}`);
      break;
    } catch (err) {
      if (attempt >= 3) throw err;
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    const err = new Error(`Telegram ${method} xatosi ${res.status}: ${data.description ?? ""}`) as Error & {
      migrateTo?: number;
    };
    err.migrateTo = data.parameters?.migrate_to_chat_id;
    throw err;
  }
  return data.result as T;
}

/** TELEGRAM_CHAT_ID: bir yoki bir nechta chat (vergul bilan). Arizalar birinchisiga yuboriladi. */
export function chatIds(): string[] {
  return (process.env.TELEGRAM_CHAT_ID || "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s && s !== "auto");
}

/** Bot o'zining ID si (token boshidagi raqam) */
export function botId(): number {
  return Number((process.env.TELEGRAM_BOT_TOKEN || "").split(":")[0]) || 0;
}

/** Ariza xabari tagidagi tugma */
export const BUY_BUTTON = {
  inline_keyboard: [[
    { text: "⭐ Sifatli mijoz", callback_data: "qual" },
    { text: "✅ Sotib oldi", callback_data: "buy" },
  ]],
};

type LeadMessage = {
  name: string;
  phone: string; // chiroyli formatda
  pageUrl?: string;
  utm?: Record<string, string>;
  answers?: Record<string, string>;
};

const ANSWER_LABELS: Record<string, string> = {
  where: "🌍 Qayerga",
  when: "📅 Qachon",
  people: "👥 Necha kishi",
  budget: "💵 Byudjet",
};

export async function sendLeadToTelegram(lead: LeadMessage): Promise<void> {
  const chatId = chatIds()[0];
  if (!chatId) {
    throw new Error("TELEGRAM_CHAT_ID .env.local da yo'q");
  }

  const time = new Date().toLocaleString("uz-UZ", { timeZone: "Asia/Tashkent" });
  // Diqqat: "Ism:" va "Telefon:" qatorlari "Sotib oldi" tugmasi uchun o'qiladi — formatini o'zgartirmang.
  const lines = [
    "🆕 <b>Yangi ariza — Sayna Tour</b>",
    "",
    `👤 <b>Ism:</b> ${escapeHtml(lead.name)}`,
    `📞 <b>Telefon:</b> ${escapeHtml(lead.phone)}`,
    `🕒 <b>Vaqt:</b> ${time}`,
  ];
  if (lead.answers && Object.keys(lead.answers).length) {
    lines.push("");
    for (const [k, v] of Object.entries(lead.answers)) {
      lines.push(`${ANSWER_LABELS[k] ?? k}: ${escapeHtml(v)}`);
    }
  }
  if (lead.utm && Object.keys(lead.utm).length) {
    lines.push("", "📊 <b>Reklama manbasi:</b>");
    for (const [k, v] of Object.entries(lead.utm)) lines.push(`• ${escapeHtml(k)}: ${escapeHtml(v)}`);
  }
  if (lead.pageUrl) lines.push("", `🔗 ${escapeHtml(lead.pageUrl)}`);
  lines.push("", "<i>Gaplashgach jiddiy mijoz bo'lsa «⭐ Sifatli mijoz», to'lov qilgach «✅ Sotib oldi» tugmasini bosing.</i>");

  const send = (chat_id: string | number) =>
    tg("sendMessage", {
      chat_id,
      text: lines.join("\n"),
      parse_mode: "HTML",
      disable_web_page_preview: true,
      reply_markup: BUY_BUTTON,
    });
  try {
    await send(chatId);
  } catch (err) {
    // Guruh "supergroup" ga aylangan bo'lsa — yangi ID ga yuboramiz
    const to = (err as { migrateTo?: number }).migrateTo;
    if (!to) throw err;
    console.error(`TELEGRAM_CHAT_ID ni ${to} ga almashtiring (guruh yangilangan)`);
    await send(to);
  }
}
