"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { formatUzPhoneInput, normalizeUzPhone } from "@/lib/phone";
import { trackPixel } from "./MetaPixel";

/** Savol-javob qadamlari. Matnlarni shu yerdan o'zgartirish mumkin. */
const QUESTIONS = [
  {
    key: "when",
    title: "Qachon sayohat qilmoqchisiz?",
    options: ["Dekabr", "Yanvar", "Fevral", "Mart", "Hali aniq emas"],
  },
  {
    key: "people",
    title: "Necha kishi borasiz?",
    options: ["1 kishi", "2 kishi", "3–4 kishi", "5 va undan ko'p"],
  },
  {
    key: "budget",
    title: "Bir kishi uchun taxminiy byudjet?",
    options: ["500 $ gacha", "500–1000 $", "1000–2000 $", "2000 $ dan yuqori"],
  },
] as const;

type Answers = Partial<Record<(typeof QUESTIONS)[number]["key"] | "where", string>>;

function getUtm(): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    const params = new URLSearchParams(window.location.search);
    params.forEach((v, k) => {
      if (k.startsWith("utm_")) out[k] = v;
    });
    // Sahifalar orasida yo'qolmasligi uchun saqlab qo'yamiz
    if (Object.keys(out).length) sessionStorage.setItem("utm", JSON.stringify(out));
    else return JSON.parse(sessionStorage.getItem("utm") || "{}");
  } catch {}
  return out;
}

export default function LeadForm() {
  const router = useRouter();
  const [step, setStep] = useState(0); // 0..2 savollar, 3 — ism va telefon
  const [answers, setAnswers] = useState<Answers>({});
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("+998 ");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const total = QUESTIONS.length + 1;
  const q = QUESTIONS[step];

  function choose(key: string, value: string) {
    setAnswers((a) => ({ ...a, [key]: value }));
    setStep((s) => s + 1);
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) return setError("Ismingizni kiriting");
    if (!normalizeUzPhone(phone)) return setError("Telefon raqamni to'liq kiriting");

    const website = (e.currentTarget.elements.namedItem("website") as HTMLInputElement)?.value;
    const eventId = crypto.randomUUID();
    setLoading(true);

    // Ko'rish (preview) nusxasi: serversiz, ariza yuborilmaydi
    if (process.env.NEXT_PUBLIC_PREVIEW === "1") {
      window.location.href = "rahmat/index.html";
      return;
    }

    try {
      const res = await fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          answers,
          website,
          eventId,
          pageUrl: window.location.href,
          utm: getUtm(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.error || "Xatolik yuz berdi");

      // Pixel + CAPI bir xil eventId bilan → Meta bitta Lead deb sanaydi
      trackPixel("Lead", { content_name: "Sayna Tour ariza", content_category: answers.budget }, eventId);
      router.push("/rahmat");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xatolik yuz berdi");
      setLoading(false);
    }
  }

  return (
    <div className="lead-form">
      <div className="quiz-progress" aria-label={`${total} qadamdan ${step + 1}-qadam`}>
        <span style={{ width: `${((step + 1) / total) * 100}%` }} />
      </div>
      <div className="quiz-step">
        {step + 1} / {total}
      </div>

      {q ? (
        <fieldset className="quiz">
          <legend>{q.title}</legend>
          <div className="quiz-options">
            {q.options.map((opt) => (
              <button
                type="button"
                key={opt}
                className={answers[q.key] === opt ? "quiz-opt is-on" : "quiz-opt"}
                onClick={() => choose(q.key, opt)}
              >
                {opt}
              </button>
            ))}
          </div>
          {step > 0 && (
            <button type="button" className="quiz-back" onClick={() => setStep((s) => s - 1)}>
              ← Orqaga
            </button>
          )}
        </fieldset>
      ) : (
        <form onSubmit={onSubmit} noValidate className="quiz-final">
          <p className="quiz-done">Ajoyib! Siz uchun mos turni tanlab, qo&apos;ng&apos;iroq qilamiz.</p>
          <label>
            <span>
              Qayerga borishni xohlaysiz? <span className="opt">(ixtiyoriy)</span>
            </span>
            <input
              type="text"
              name="where"
              placeholder="Masalan: tog'lar, dengiz, Yevropa…"
              value={answers.where ?? ""}
              onChange={(e) => setAnswers((a) => ({ ...a, where: e.target.value.slice(0, 100) }))}
              maxLength={100}
            />
          </label>
          <label>
            Ismingiz
            <input
              type="text"
              name="name"
              autoComplete="given-name"
              placeholder="Ismingiz"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              required
            />
          </label>
          <label>
            Telefon raqam
            <input
              type="tel"
              name="phone"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+998 __ ___ __ __"
              value={phone}
              onChange={(e) => setPhone(formatUzPhoneInput(e.target.value))}
              required
            />
          </label>
          {/* Botlar uchun tuzoq — odamlar buni ko'rmaydi */}
          <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="quiz-submit" disabled={loading}>
            {loading ? "Yuborilmoqda…" : "Yuborish"}
          </button>
          <button type="button" className="quiz-back" onClick={() => setStep((s) => s - 1)}>
            ← Orqaga
          </button>
        </form>
      )}
    </div>
  );
}
