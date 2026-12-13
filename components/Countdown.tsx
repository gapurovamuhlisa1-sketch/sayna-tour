"use client";

import { useEffect, useState } from "react";

const SECONDS = 10;
const R = 54;
const CIRC = 2 * Math.PI * R;

export default function Countdown({ href }: { href: string }) {
  const [left, setLeft] = useState(SECONDS);

  useEffect(() => {
    const started = Date.now();
    const id = setInterval(() => {
      const remaining = Math.max(0, SECONDS - Math.floor((Date.now() - started) / 1000));
      setLeft(remaining);
      if (remaining === 0) {
        clearInterval(id);
        window.location.href = href;
      }
    }, 200);
    return () => clearInterval(id);
  }, [href]);

  return (
    <div className="countdown" aria-live="polite">
      <svg width="140" height="140" viewBox="0 0 140 140" aria-hidden="true">
        <circle cx="70" cy="70" r={R} fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="10" />
        <circle
          className="countdown-ring"
          cx="70"
          cy="70"
          r={R}
          fill="none"
          stroke="#FFC857"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={CIRC}
          style={{ animationDuration: `${SECONDS}s`, ["--circ" as string]: `${CIRC}` }}
          transform="rotate(-90 70 70)"
        />
      </svg>
      <span className="countdown-num">{left}</span>
    </div>
  );
}
