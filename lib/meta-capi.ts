import "server-only";
import { createHash } from "crypto";

const GRAPH_VERSION = "v21.0";

const sha256 = (v: string) => createHash("sha256").update(v.trim().toLowerCase()).digest("hex");

type CapiEvent = {
  eventName: "Lead" | "Purchase" | "PageView" | "Contact" | "QualifiedLead";
  eventId: string;
  /** website — saytdagi harakat; system_generated — menejer CRM/Telegramda belgilagan sotuv */
  actionSource?: "website" | "system_generated" | "phone_call";
  eventSourceUrl?: string;
  ip?: string;
  userAgent?: string;
  fbp?: string;
  fbc?: string;
  phone?: string; // faqat raqamlar, 998 bilan
  firstName?: string;
  customData?: { value?: number; currency?: string; content_name?: string };
};

/**
 * Meta Conversions API ga hodisa yuboradi.
 * Lead: Pixel bilan bir xil eventId → Meta bitta hodisa deb hisoblaydi (deduplikatsiya).
 * Purchase: telefon raqami (external_id ham) orqali shu odamning Lead'i bilan bog'lanadi.
 */
export async function sendCapiEvent(e: CapiEvent): Promise<{ ok: boolean; error?: string }> {
  const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID;
  const token = process.env.META_CAPI_ACCESS_TOKEN;
  if (!pixelId || !token || pixelId.startsWith("000")) {
    return { ok: false, error: "Meta Pixel ID yoki CAPI token sozlanmagan" };
  }

  const user_data: Record<string, unknown> = { country: [sha256("uz")] };
  if (e.phone) {
    user_data.ph = [sha256(e.phone)];
    user_data.external_id = [sha256(e.phone)];
  }
  if (e.firstName) user_data.fn = [sha256(e.firstName.split(/\s+/)[0])];
  if (e.ip) user_data.client_ip_address = e.ip;
  if (e.userAgent) user_data.client_user_agent = e.userAgent;
  if (e.fbp) user_data.fbp = e.fbp;
  if (e.fbc) user_data.fbc = e.fbc;

  const event: Record<string, unknown> = {
    event_name: e.eventName,
    event_time: Math.floor(Date.now() / 1000),
    event_id: e.eventId,
    action_source: e.actionSource ?? "website",
    user_data,
  };
  if (e.eventSourceUrl) event.event_source_url = e.eventSourceUrl;
  if (e.customData) event.custom_data = e.customData;

  const payload: Record<string, unknown> = { data: [event] };
  const testCode = process.env.META_TEST_EVENT_CODE;
  if (testCode) payload.test_event_code = testCode;

  const res = await fetch(
    `https://graph.facebook.com/${GRAPH_VERSION}/${pixelId}/events?access_token=${encodeURIComponent(token)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    }
  );
  if (!res.ok) {
    const text = await res.text();
    console.error("Meta CAPI xatosi:", res.status, text);
    return { ok: false, error: text.slice(0, 300) };
  }
  return { ok: true };
}
