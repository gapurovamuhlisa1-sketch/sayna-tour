import { NextRequest, NextResponse } from "next/server";
import { BUY_BUTTON, botId, chatIds, escapeHtml, tg, webhookSecret } from "@/lib/telegram";
import { sendCapiEvent } from "@/lib/meta-capi";
import { normalizeUzPhone } from "@/lib/phone";

export const runtime = "nodejs";

/*
  Telegram webhook: "✅ Sotib oldi" tugmasi → bot summani so'raydi →
  menejer javob yozadi → Metaga Purchase hodisasi yuboriladi.
  Ma'lumotlar bazasi kerak emas: ism va telefon ariza xabarining o'zidan o'qiladi.
*/

type TgUser = { id: number; first_name?: string; last_name?: string; username?: string };
type TgChat = { id: number; type?: string; title?: string };
type TgMessage = {
  message_id: number;
  chat: TgChat;
  from?: TgUser;
  text?: string;
  reply_to_message?: TgMessage;
  new_chat_members?: TgUser[];
  group_chat_created?: boolean;
  supergroup_chat_created?: boolean;
  migrate_to_chat_id?: number;
};
type TgUpdate = {
  message?: TgMessage;
  callback_query?: { id: string; from: TgUser; data?: string; message?: TgMessage };
};

const ok = () => NextResponse.json({ ok: true });

function allowedChat(chatId: number): boolean {
  return chatIds().includes(String(chatId));
}

/** Tugmani bosgan / summani yozgan menejer ismi */
function who(u?: TgUser): string {
  if (!u) return "";
  return [u.first_name, u.last_name].filter(Boolean).join(" ") || (u.username ? "@" + u.username : "");
}

/** Ariza xabaridan ism va telefonni o'qiydi */
function parseLead(text = "") {
  const name = text.match(/Ism:\s*(.+)/)?.[1]?.trim();
  const phoneRaw = text.match(/Telefon:\s*([+\d\s()-]+)/)?.[1] ?? "";
  const phone = normalizeUzPhone(phoneRaw);
  return { name, phone };
}

/** "1200$", "1 200 usd", "14 500 000" (so'm) → dollar qiymati */
function parseAmount(input: string): { value: number; currency: string; label: string } | null {
  const t = input.toLowerCase().replace(/[\s\u00a0]/g, "");
  let digits = t.replace(/[^\d.,]/g, "");
  // 14,500,000 yoki 14.500.000 — minglik ajratgichlar; 1200,50 — kasr
  if (/^\d{1,3}([.,]\d{3})+$/.test(digits)) digits = digits.replace(/[.,]/g, "");
  else digits = digits.replace(",", ".");
  const num = parseFloat(digits);
  if (!num || !isFinite(num) || num <= 0) return null;

  const currency = (process.env.META_PURCHASE_CURRENCY || "USD").toUpperCase();
  const isUsd = /\$|usd|dollar|долл/.test(t);
  const rate = Number(process.env.UZS_PER_USD || 12000);

  if (currency === "UZS") {
    const value = isUsd ? Math.round(num * rate) : Math.round(num);
    return { value, currency, label: `${value.toLocaleString("ru-RU")} so'm` };
  }
  // USD (standart)
  const value = isUsd ? num : Math.round((num / rate) * 100) / 100;
  const label = isUsd
    ? `${num.toLocaleString("ru-RU")} $`
    : `${num.toLocaleString("ru-RU")} so'm (≈ ${value.toLocaleString("ru-RU")} $)`;
  return { value, currency: "USD", label };
}

export async function POST(req: NextRequest) {
  // Faqat Telegram'dan kelgan so'rovlar (setWebhook dagi secret_token)
  const secret = webhookSecret();
  if (!secret || req.headers.get("x-telegram-bot-api-secret-token") !== secret) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const update = (await req.json().catch(() => null)) as TgUpdate | null;
  if (!update) return ok();

  try {
    // 1) "Sotib oldi" tugmasi bosildi
    const cq = update.callback_query;
    if (cq?.message) {
      const msg = cq.message;
      if (!allowedChat(msg.chat.id)) return ok();

      if (cq.data === "qual") {
        const { name, phone } = parseLead(msg.text);
        if (!phone) {
          await tg("answerCallbackQuery", { callback_query_id: cq.id, text: "Xabardan telefon raqam topilmadi." });
          return ok();
        }
        const result = await sendCapiEvent({
          eventName: "QualifiedLead",
          eventId: `qual-${msg.chat.id}-${msg.message_id}`,
          actionSource: "system_generated",
          phone,
          firstName: name,
        });
        if (!result.ok) {
          await tg("answerCallbackQuery", { callback_query_id: cq.id, text: "Metaga yuborilmadi: " + (result.error ?? "").slice(0, 150), show_alert: true });
          return ok();
        }
        await tg("editMessageReplyMarkup", {
          chat_id: msg.chat.id,
          message_id: msg.message_id,
          reply_markup: { inline_keyboard: [[
            { text: `⭐ Sifatli ✓ ${who(cq.from)}`.slice(0, 60), callback_data: "qdone" },
            { text: "✅ Sotib oldi", callback_data: "buy" },
          ]] },
        }).catch(() => {});
        await tg("answerCallbackQuery", { callback_query_id: cq.id, text: "⭐ Sifatli mijoz sifatida Metaga yuborildi" });
        return ok();
      }
      if (cq.data === "qdone") {
        await tg("answerCallbackQuery", { callback_query_id: cq.id, text: "Bu mijoz allaqachon sifatli deb belgilangan." });
        return ok();
      }
      if (cq.data === "done") {
        await tg("answerCallbackQuery", { callback_query_id: cq.id, text: "Bu mijoz allaqachon sotuv deb belgilangan." });
        return ok();
      }
      if (cq.data === "buy") {
        const { name, phone } = parseLead(msg.text);
        if (!phone) {
          await tg("answerCallbackQuery", { callback_query_id: cq.id, text: "Xabardan telefon raqam topilmadi." });
          return ok();
        }
        await tg("answerCallbackQuery", { callback_query_id: cq.id });
        await tg("sendMessage", {
          chat_id: msg.chat.id,
          reply_to_message_id: msg.message_id,
          parse_mode: "HTML",
          text: [
            "💰 <b>Sotuv summasini yozing</b>",
            `👤 Ism: ${escapeHtml(name || "-")}`,
            `📞 Telefon: +${phone}`,
            `#lead${msg.message_id}`,
            `🧑‍💼 Menejer: ${escapeHtml(who(cq.from) || "-")}`,
            "",
            "Shu xabarga <b>javob (reply)</b> qilib yozing, masalan: <code>1200$</code> yoki <code>14 500 000</code>",
          ].join("\n"),
          reply_markup: { force_reply: true, selective: true, input_field_placeholder: "Masalan: 1200$" },
        });
        return ok();
      }
      return ok();
    }

    const m = update.message;

    // Bot guruhga qo'shildi yoki /id buyrug'i — chat ID ni ko'rsatamiz (sozlash uchun)
    const addedMe =
      m?.group_chat_created || m?.supergroup_chat_created || m?.new_chat_members?.some((u) => u.id === botId());
    if (m && (addedMe || /^\/(id|start)(@\w+)?$/.test(m.text?.trim() ?? ""))) {
      const connected = allowedChat(m.chat.id);
      await tg("sendMessage", {
        chat_id: m.chat.id,
        parse_mode: "HTML",
        text: connected
          ? `✅ Bu chat ulangan — yangi arizalar shu yerga keladi.\nChat ID: <code>${m.chat.id}</code>`
          : `👋 Salom! Bu chatning ID si: <code>${m.chat.id}</code>\nArizalar shu yerga kelishi uchun bu ID saytga ulanishi kerak.`,
      });
      return ok();
    }
    if (m?.migrate_to_chat_id) {
      await tg("sendMessage", {
        chat_id: m.migrate_to_chat_id,
        parse_mode: "HTML",
        text: `ℹ️ Guruh yangilandi. Yangi chat ID: <code>${m.migrate_to_chat_id}</code> — saytdagi TELEGRAM_CHAT_ID ni shunga almashtiring.`,
      }).catch(() => {});
      return ok();
    }

    // 2) Menejer summani yozdi (bot so'roviga reply)
    const prompt = m?.reply_to_message;
    if (m?.text && prompt?.text?.includes("#lead") && allowedChat(m.chat.id)) {
      const leadMsgId = Number(prompt.text.match(/#lead(\d+)/)?.[1]);
      const { name, phone } = parseLead(prompt.text);
      const amount = parseAmount(m.text);

      if (!amount || !phone || !leadMsgId) {
        await tg("sendMessage", {
          chat_id: m.chat.id,
          reply_to_message_id: m.message_id,
          text: "Summani tushunmadim. Iltimos, savolga javob qilib raqam yozing: masalan 1200$ yoki 14 500 000",
        });
        return ok();
      }

      const result = await sendCapiEvent({
        eventName: "Purchase",
        eventId: `purchase-${m.chat.id}-${leadMsgId}`, // takror bosilsa ham Meta bir marta sanaydi
        actionSource: "system_generated",
        phone,
        firstName: name && name !== "-" ? name : undefined,
        customData: { value: amount.value, currency: amount.currency, content_name: "Sayna Tour sayohat" },
      });

      if (!result.ok) {
        await tg("sendMessage", {
          chat_id: m.chat.id,
          reply_to_message_id: m.message_id,
          text: `⚠️ Metaga yuborilmadi: ${result.error}`,
        });
        return ok();
      }

      // Ariza xabaridagi tugmani "Sotildi" ga almashtiramiz
      await tg("editMessageReplyMarkup", {
        chat_id: m.chat.id,
        message_id: leadMsgId,
        reply_markup: { inline_keyboard: [[{ text: `✅ Sotildi — ${amount.label} · ${who(m.from)}`.slice(0, 64), callback_data: "done" }]] },
      }).catch(() => {});

      await tg("sendMessage", {
        chat_id: m.chat.id,
        reply_to_message_id: m.message_id,
        text: `✅ Sotuv Metaga yuborildi: ${amount.label}\n👤 ${name || "-"} · +${phone}\n🧑‍💼 Sotdi: ${who(m.from) || "-"}`,
      });
    }
  } catch (err) {
    console.error("Telegram webhook xatosi:", err);
  }
  return ok(); // Telegram qayta-qayta yubormasligi uchun doim 200
}

// Brauzerda ochilsa — ishlayotganini ko'rsatadi
export async function GET(req: NextRequest) {
  // Webhook uzilib qolgan bo'lsa (?fix=1): navbatdagi xabarlardan guruhlarni topadi va webhookni qayta ulaydi.
  // Faqat webhook bo'sh bo'lganda ishlaydi — ishlab turgan ulanishga tegmaydi.
  if (req.nextUrl.searchParams.get("fix") === "1") try {
    const cur = await tg<{ url?: string }>("getWebhookInfo", {});
    if (cur.url) return NextResponse.json({ ok: true, note: "webhook allaqachon ulangan", url: cur.url });
    const updates = await tg<TgUpdate[]>("getUpdates", { limit: 100, timeout: 0 }).catch(() => []);
    const chats = new Map<number, { title?: string; type?: string }>();
    for (const u of updates) {
      const c = u.message?.chat ?? u.callback_query?.message?.chat;
      if (c) chats.set(c.id, { title: c.title, type: c.type });
    }
    const url = `${req.nextUrl.origin}/api/telegram/webhook`;
    await tg("setWebhook", { url, secret_token: webhookSecret(), allowed_updates: ["message", "callback_query"] });
    return NextResponse.json({ ok: true, webhook: url, chats: [...chats].map(([id, c]) => ({ id, ...c })) });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e).slice(0, 300) });
  }
  // Tashxis: webhook holati va bot sozlamalari (maxfiy ma'lumot qaytarmaydi)
  const info = await tg<Record<string, unknown>>("getWebhookInfo", {}).catch((e): Record<string, unknown> => ({ error: String(e) }));
  const me = await tg<Record<string, unknown>>("getMe", {}).catch((e): Record<string, unknown> => ({ error: String(e) }));
  return NextResponse.json({
    ok: true,
    service: "Sayna Tour Telegram webhook",
    button: BUY_BUTTON.inline_keyboard[0][0].text,
    webhook: {
      url: info.url,
      pending: info.pending_update_count,
      last_error: info.last_error_message,
      last_error_date: info.last_error_date ? new Date(Number(info.last_error_date) * 1000).toISOString() : undefined,
      allowed_updates: info.allowed_updates,
      error: info.error,
    },
    bot: { username: me.username, can_join_groups: me.can_join_groups, reads_all_group_messages: me.can_read_all_group_messages },
    chats: chatIds().length,
  });
}
