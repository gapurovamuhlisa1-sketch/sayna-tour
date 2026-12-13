import type { Metadata } from "next";
import Countdown from "@/components/Countdown";
import WinterScene from "@/components/WinterScene";

export const metadata: Metadata = {
  title: "Rahmat! — Sayna Tour",
  robots: { index: false, follow: false },
};

const TELEGRAM = process.env.NEXT_PUBLIC_TELEGRAM_CHANNEL_URL || "https://t.me/";

export default function ThankYou() {
  return (
    <main className="thanks">
      <WinterScene className="scene-full" />
      <svg className="thanks-plane" viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"
          fill="#fff"
        />
      </svg>

      <div className="thanks-card">
        <div className="check" aria-hidden="true">
          <svg viewBox="0 0 52 52">
            <circle cx="26" cy="26" r="24" fill="none" />
            <path d="M14 27l8 8 16-17" fill="none" />
          </svg>
        </div>
        <h1>Rahmat! Arizangiz qabul qilindi</h1>
        <p>Menejerimiz tez orada siz bilan bog&apos;lanadi. Shu orada Telegram kanalimizdagi eng so&apos;nggi takliflarni ko&apos;ring.</p>

        <Countdown href={TELEGRAM} />
        <p className="thanks-small">soniyadan so&apos;ng Telegram kanalimizga o&apos;tasiz</p>

        <a href={TELEGRAM} className="btn btn-yellow">
          Hozir o&apos;tish
        </a>
      </div>
    </main>
  );
}
