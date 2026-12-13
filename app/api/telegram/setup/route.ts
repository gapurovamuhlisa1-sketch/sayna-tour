import { NextRequest, NextResponse } from "next/server";
import { tg } from "@/lib/telegram";

export const runtime = "nodejs";

/*
  Bir martalik sozlash (sayt joylangandan keyin):
  1) botga /start yozgan chatni topadi (TELEGRAM_CHAT_ID uchun),
  2) "Sotib oldi" / "Sifatli mijoz" tugmalari uchun webhook'ni shu saytga ulaydi,
  3) chatga sinov xabari yuboradi.
  Faqat POST va to'g'ri "x-setup-secret" sarlavhasi (TELEGRAM_WEBHOOK_SECRET) bilan ishlaydi.
*/

type Update = { message?: { chat: { id: number; type: string; title?: string; first_name?: string } } };

export async function POST(req: NextRequest) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!secret || req.headers.get("x-setup-secret") !== secret) {
    return NextResponse.json({ ok: false }, { status: 401 });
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

  // 2) Webhook
  await tg("setWebhook", {
    url: `${origin}/api/telegram/webhook`,
    secret_token: secret,
    allowed_updates: ["message", "callback_query"],
  });
  result.webhook = `${origin}/api/telegram/webhook`;

  return NextResponse.json({ ok: true, ...result });
}
