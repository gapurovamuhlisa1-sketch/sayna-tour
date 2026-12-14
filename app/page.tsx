import LeadForm from "@/components/LeadForm";
import VideoTestimonials from "@/components/VideoTestimonials";
import WinterScene from "@/components/WinterScene";
import Tilt from "@/components/Tilt";
import Snowfall from "@/components/Snowfall";
import StickyBar from "@/components/StickyBar";
import ContactLink from "@/components/ContactLink";
import Flakes3D from "@/components/Flakes3D";
import Reveal from "@/components/Reveal";

const PHONE = process.env.NEXT_PUBLIC_PHONE || "+998 94 436 66 44";
const TELEGRAM = process.env.NEXT_PUBLIC_TELEGRAM_CHANNEL_URL || "#";
const INSTAGRAM = process.env.NEXT_PUBLIC_INSTAGRAM_URL || "";

const REASONS = [
  { big: "6000+", text: "mijoz biz bilan dam oldi" },
  { big: "15 daq.", text: "ichida menejer qo'ng'iroq qiladi" },
  { big: "24/7", text: "sayohat davomida aloqadamiz" },
];

export default function Home() {
  return (
    <>
      <Flakes3D />
      <header className="container header">
        <a href="#" className="logo" aria-label="Sayna Tour bosh sahifa">
          sayna<span>.</span>tour
        </a>
        <nav className="nav">
          <a href="#afzalliklar" className="pill">Afzalliklar</a>
          <a href="#fikrlar" className="pill">Fikrlar</a>
          <a href="#ariza" className="pill pill-dark">Ariza qoldirish</a>
        </nav>
      </header>

      <main>
        <section className="container hero-wrap">
          <div className="hero">
            <WinterScene showcase />
            <div className="hero-content">
              <span className="badge">Qishki takliflar ochiq</span>
              <h1 className="text-3d">Chemodanni yig&apos;ing — qolganini biz qilamiz!</h1>
              <p className="hero-text">
                Qorli tog&apos;lar, Yangi yil kayfiyati yoki qishda issiq dengiz. Turlar, chiptalar va vizalar — Sayna Tour
                bilan oson va tez.
              </p>
              <div className="hero-actions">
                <a href="#ariza" className="btn btn-dark btn-3d">Turni tanlashga yordam</a>
                <a href="#fikrlar" className="btn btn-light btn-3d">Mijozlar fikri</a>
              </div>
            </div>
          </div>
        </section>

        <section id="afzalliklar" className="dark-band">
          <Snowfall />
          <div className="container stack">
            <Reveal>
              <h2 className="text-3d">Nega bizni tanlashadi</h2>
            </Reveal>
            <div className="reasons">
              {REASONS.map((r, i) => (
                <Reveal key={r.big} delay={i * 140}>
                  <Tilt className="reason" max={18}>
                    <div className="reason-big">{r.big}</div>
                    <div className="reason-text">{r.text}</div>
                  </Tilt>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section id="fikrlar" className="container stack section">
          <Reveal className="section-head">
            <h2 className="h2-3d">Sayohatchilar fikri</h2>
            <p>Mijozlarimiz sayohatdan to&apos;g&apos;ridan-to&apos;g&apos;ri yuborgan videolar.</p>
          </Reveal>
          <VideoTestimonials />
        </section>

        <section id="ariza" className="container form-section">
          <Reveal>
          <Tilt className="form-card" max={5}>
            <Snowfall />
            <div className="form-intro">
              <h2 className="text-3d">Ariza qoldiring — turni birga tanlaymiz</h2>
              <p>Bepul maslahat. Hech qanday majburiyatsiz.</p>
            </div>
            <LeadForm />
          </Tilt>
          </Reveal>
        </section>
      </main>

      <footer className="container footer">
        <div className="logo logo-sm">sayna.tour</div>
        <ContactLink href={`tel:${PHONE.replace(/[^\d+]/g, "")}`} method="phone" className="footer-phone">
          {PHONE}
        </ContactLink>
        <div className="footer-links">
          <ContactLink href={TELEGRAM} method="telegram">Telegram</ContactLink>
          {INSTAGRAM && <ContactLink href={INSTAGRAM} method="instagram">Instagram</ContactLink>}
        </div>
      </footer>
      <StickyBar phone={PHONE} />
    </>
  );
}
