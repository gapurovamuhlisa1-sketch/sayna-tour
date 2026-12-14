"use client";

import { useRef, useState } from "react";
import Tilt from "./Tilt";
import Reveal from "./Reveal";

const VIDEOS = [
  { src: "/videos/otziv1.mp4", poster: "/videos/otziv1.jpg", label: "Sayohatchi fikri · 0:54" },
  { src: "/videos/otziv2.mp4", poster: "/videos/otziv2.jpg", label: "Sayohatchi fikri · 0:54" },
  { src: "/videos/otziv3.mp4", poster: "/videos/otziv3.jpg", label: "Sayohatchi fikri · 0:17" },
];

function VideoCard({ src, poster, label, index }: (typeof VIDEOS)[number] & { index: number }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  function play() {
    // Bir vaqtda faqat bitta video o'ynasin
    document.querySelectorAll<HTMLVideoElement>(".video-card video").forEach((v) => {
      if (v !== ref.current) v.pause();
    });
    ref.current?.play();
  }

  return (
    <div className="video-card">
      <Tilt className="video-frame" max={8}>
        <video
          ref={ref}
          src={src}
          poster={poster}
          preload="none"
          playsInline
          controls={playing}
          onPlay={() => setPlaying(true)}
          onEnded={() => setPlaying(false)}
          aria-label={`Mijoz video-fikri ${index + 1}`}
        />
        {!playing && (
          <button type="button" className="play-btn" onClick={play} aria-label="Videoni ko'rish">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M8 5v14l11-7z" />
            </svg>
          </button>
        )}
      </Tilt>
      <div className="video-label">{label}</div>
    </div>
  );
}

export default function VideoTestimonials() {
  return (
    <div className="video-grid">
      {VIDEOS.map((v, i) => (
        <Reveal key={v.src} delay={i * 150} from={i === 0 ? "left" : i === 2 ? "right" : "up"}>
          <VideoCard {...v} index={i} />
        </Reveal>
      ))}
    </div>
  );
}
