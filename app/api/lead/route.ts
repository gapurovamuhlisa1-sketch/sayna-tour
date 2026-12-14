import { NextRequest, NextResponse } from "next/server";
import { normalizeUzPhone, prettyUzPhone } from "@/lib/phone";
import { sendLeadToTelegram } from "@/lib/telegram";
import { sendCapiEvent } from "@/lib/meta-capi";

export const runtime = "nodejs";

// Oddiy spam himoyasi: bitta IP dan 1 daqiqada 5 tadan ko'p ariza qabul qilinmaydi
const hits = new Map<string, number[]>();
function tooMany(ip: string): boolean {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  list.push(now);
  hits.set(ip, list);
  return list.length > 5;
}

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Noto'g'ri so'rov" }, { status: 400 });
  }

  // Honeypot: botlar yashirin maydonni to'ldiradi
  if (typeof body.website === "string" && body.website.trim() !== "") {
    return NextResponse.json({ ok: true });
  }

  const name = String(body.name ?? "").trim().slice(0, 80);
  const phone = normalizeUzPhone(String(body.phone ?? ""));
  const eventId = String(body.eventId ?? "").slice(0, 64) || crypto.randomUUID();
  const pageUrl = String(body.pageUrl ?? "").slice(0, 500);

  if (name.length < 2) {
    return NextResponse.json({ ok: false, error: "Ismingizni kiriting" }, { status: 422 });
  }
  if (!phone) {
    return NextResponse.json({ ok: false, error: "Telefon raqamni to'liq kiriting" }, { status: 422 });
  }

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    req.headers.get("x-real-ip") ||
    undefined;
  if (ip && tooMany(ip)) {
    return NextResponse.json({ ok: false, error: "Juda ko'p urinish. Birozdan so'ng qayta urinib ko'ring." }, { status: 429 });
  }

  // Savol-javob formasidagi javoblar
  const ANSWER_KEYS = ["where", "when", "people", "budget"] as const;
  const answers: Record<string, string> = {};
  if (body.answers && typeof body.answers === "object") {
    for (const k of ANSWER_KEYS) {
      const v = (body.answers as Record<string, unknown>)[k];
      if (typeof v === "string" && v.trim()) answers[k] = v.trim().slice(0, 100);
    }
  }

  const utm: Record<string, string> = {};
  if (body.utm && typeof body.utm === "object") {
    for (const k of UTM_KEYS) {
      const v = (body.utm as Record<string, unknown>)[k];
      if (typeof v === "string" && v) utm[k] = v.slice(0, 120);
    }
  }

  try {
    await sendLeadToTelegram({ name, phone: prettyUzPhone(phone), pageUrl, utm, answers });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ ok: false, error: "Yuborishda xatolik. Qayta urinib ko'ring." }, { status: 502 });
  }

  // CAPI xatosi arizani to'xtatmasligi kerak
  const capi = await sendCapiEvent({
    eventName: "Lead",
    eventId,
    eventSourceUrl: pageUrl || process.env.NEXT_PUBLIC_SITE_URL,
    ip,
    userAgent: req.headers.get("user-agent") ?? undefined,
    fbp: req.cookies.get("_fbp")?.value,
    fbc: req.cookies.get("_fbc")?.value,
    phone,
    firstName: name,
  }).catch((e) => {
    console.error(e);
    return { ok: false, error: "CAPI so'rovi bajarilmadi" };
  });

  // capi: Meta Conversions API natijasi (tekshirish uchun; maxfiy ma'lumot qaytarilmaydi)
  return NextResponse.json({ ok: true, capi: capi.ok ? "ok" : "xato" });
}
