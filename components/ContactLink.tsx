"use client";

import { ReactNode } from "react";
import { trackPixel } from "./MetaPixel";

/** Telefon / Telegram / Instagram havolasi: bosilganda Metaga "Contact" hodisasi yuboriladi */
export default function ContactLink({
  href,
  method,
  className,
  children,
}: {
  href: string;
  method: "phone" | "telegram" | "instagram";
  className?: string;
  children: ReactNode;
}) {
  const external = href.startsWith("http");
  return (
    <a
      href={href}
      className={className}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      onClick={() => trackPixel("Contact", { method })}
    >
      {children}
    </a>
  );
}
