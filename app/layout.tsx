import type { Metadata, Viewport } from "next";
import "@fontsource/unbounded/500.css";
import "@fontsource/unbounded/700.css";
import "@fontsource/unbounded/800.css";
import "@fontsource/onest/400.css";
import "@fontsource/onest/500.css";
import "@fontsource/onest/700.css";
import MetaPixel from "@/components/MetaPixel";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://saynatour.uz";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Sayna Tour — sayohatlar, turlar, aviachipta va viza",
  description:
    "Sayna Tour bilan qishki ta'tilni oson rejalashtiring: tayyor turlar, aviachiptalar, mehmonxonalar va viza xizmati. Bepul maslahat uchun ariza qoldiring.",
  openGraph: {
    title: "Sayna Tour — Chemodanni yig'ing, qolganini biz qilamiz!",
    description: "Turlar, chiptalar va vizalar — Sayna Tour bilan oson va tez.",
    url: siteUrl,
    siteName: "Sayna Tour",
    locale: "uz_UZ",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#1D4E9E",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uz">
      <body>
        {children}
        <MetaPixel />
      </body>
    </html>
  );
}
