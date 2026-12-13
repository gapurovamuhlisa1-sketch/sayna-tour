import { NextRequest, NextResponse } from "next/server";
import { tg, webhookSecret } from "@/lib/telegram";

export const runtime = "nodejs";

/*
  Bir martalik sozlash (sayt joylangandan keyin):
  1) botga /start yozgan chatni topadi (TELEGRAM_CHAT_ID uchun),
  2) "Sotib oldi" / "Sifatli mijoz" tugmalari uchun webhook'ni shu saytga ulaydi,
  3) chatga sinov xabari yuboradi.
  Faqat POST, va faqat TELEGRAM_CHAT_ID hali "auto" bo'lgan paytda ishlaydi.
*/

type Update = { message?: { chat: { id: number; type: string; title?: string; first_name?: string } } };

export async function POST(req: NextRequest) {
  // Faqat bir marta: TELEGRAM_CHAT_ID hali "auto" bo'lgandagina ishlaydi.
  // Chat ID Vercel'ga yozilgach, bu yo'l butunlay yopiladi.
  const secret = webhookSecret();
  if (!secret || (process.env.TELEGRAM_CHAT_ID || "auto") !== "auto") {
    return NextResponse.json({ ok: false, error: "Sozlash allaqachon bajarilgan" }, { status: 403 });
  }

  const origin = req.nextUrl.origin;
  const result: Record<string, unknown> = {};

  // 1) Chat ID: webhook o'chirilib, so'nggi xabarlar o'qiladi
  await tg("deleteWebhook", {});
  const updates = await tg<Update[]>("getUpdates", { limit: 100 });
  const chats = updates.map((u) => u.message?.chat).filter(Boolean) as NonNullable<Update["message"]>["chat"][];
  const chat = chats.reverse()[0];
  if (chat) {
    result.chatId = String(chat.id);
    result.chatName = chat.title || chat.first_name;
    await tg("sendMessage", {
      chat_id: chat.id,
      text: "✅ Sayna Tour sayti ulandi. Saytdan kelgan arizalar shu yerga tushadi.",
    });
  } else {
    result.chatId = null;
    result.note = "Botga /start yozilgan chat topilmadi";
  }

  // Chat topilmasa webhook ulanmaydi: botga /start yozib, sozlashni qayta chaqirish kerak
  if (!chat) return NextResponse.json({ ok: true, ...result });

  // 2) Webhook
  await tg("setWebhook", {
    url: `${origin}/api/telegram/webhook`,
    secret_token: secret,
    allowed_updates: ["message", "callback_query"],
  });
  result.webhook = `${origin}/api/telegram/webhook`;

  return NextResponse.json({ ok: true, ...result });
}
