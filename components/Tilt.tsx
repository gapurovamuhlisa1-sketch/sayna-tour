"use client";

import { ElementType, PointerEvent, ReactNode, useRef } from "react";

/** Sichqoncha ustiga borganda elementni 3D egadi va ustidan yaltiroq nur o'tkazadi. */
export default function Tilt({
  children,
  className = "",
  max = 10,
  as: Tag = "div",
  id,
}: {
  children: ReactNode;
  className?: string;
  max?: number;
  as?: ElementType;
  id?: string;
}) {
  const ref = useRef<HTMLElement>(null);

  function onMove(e: PointerEvent<HTMLElement>) {
    if (e.pointerType !== "mouse" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    ref.current.style.setProperty("--rx", `${(0.5 - py) * max}deg`);
    ref.current.style.setProperty("--ry", `${(px - 0.5) * max}deg`);
    ref.current.style.setProperty("--mx", `${px * 100}%`);
    ref.current.style.setProperty("--my", `${py * 100}%`);
  }
  function onLeave() {
    ref.current?.style.setProperty("--rx", "0deg");
    ref.current?.style.setProperty("--ry", "0deg");
  }

  return (
    <Tag ref={ref} id={id} className={`tilt ${className}`} onPointerMove={onMove} onPointerLeave={onLeave}>
      {children}
      <span className="tilt-shine" aria-hidden="true" />
    </Tag>
  );
}
