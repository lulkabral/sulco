import type { Metadata } from "next";
import Link from "next/link";
import { BeatbackGate, BigCountdown } from "@/components/beatback/BigCountdown";
import { BeatbackCountdown } from "@/components/beatback/BeatbackCountdown";
import { BeatbackUsernameForm } from "@/components/beatback/BeatbackUsernameForm";
import { dmMono } from "@/components/beatback/player/fonts";
import "@/components/beatback/entrance.css";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { LogoLink } from "@/components/Logo";
import { getBeatbackI18n } from "@/i18n/beatback/server";
import { OG_LOCALE } from "@/i18n/config";

export async function generateMetadata(): Promise<Metadata> {
  const { lang, b } = await getBeatbackI18n();
  const ogUrl = `/og/beatback/${lang}`;
  return {
    title: b.meta.title,
    description: b.meta.description,
    openGraph: {
      title: `${b.meta.title} · sulco`,
      description: b.meta.description,
      locale: OG_LOCALE[lang],
      type: "website",
      images: [{ url: ogUrl, width: 1200, height: 630, alt: b.og.alt }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${b.meta.title} · sulco`,
      description: b.meta.description,
      images: [{ url: ogUrl, alt: b.og.alt }],
    },
  };
}


export default async function BeatbackLandingPage() {
  const { b, href } = await getBeatbackI18n();
  const e = b.entrance;
  return (
    <main id="conteudo" className={`bb-entry ${dmMono.variable}`}>
      <header>
        <LogoLink />
        <nav><Link href={href("/")}>{e.monthly}</Link><LanguageSwitcher /></nav>
      </header>
      <section className="hero">
        <div>
          <div className="release"><BeatbackCountdown variant="stage" /></div>
          <h1><small>{e.hello}</small>{e.line1}<span>{e.line2}</span></h1>
          <p className="intro">{e.intro}</p>
          {/* Antes da estreia (30/11), a contagem grande fica no lugar do formulário. */}
          <BeatbackGate
            locked={
              <div className="bb-lock">
                <BigCountdown
                  units={b.landing.countdownUnitsLong}
                  label={b.landing.countdownTitle}
                  className="bb-count"
                  cellClassName="c"
                  numClassName="n"
                  unitClassName="u"
                />
                <p className="hint">{b.landing.lockedNote}</p>
              </div>
            }
          >
            <div className="entry-form"><BeatbackUsernameForm variant="beatback" /></div>
            <p className="hint">{e.hint}</p>
          </BeatbackGate>
          <div className="links"><a href="#beatback-preview">{e.preview}</a></div>
        </div>
        <div className="art" aria-hidden="true">
          <div className="record"><div className="label"><span className="mono">{e.side}</span><strong>{e.year}</strong><i className="hole" /><span className="mono">33⅓ rpm</span></div></div>
          <div className="sleeve"><span className="mono">{e.presents}</span><div className="big">beatback.</div><div className="year">2026</div><div className="arcs" /></div>
          <div className="edition"><span className="mono">{e.edition}</span><b>{e.unique}</b><span className="mono">{e.yours}</span></div>
        </div>
      </section>
      <section className="tracks" id="beatback-preview"><div>
        <h2>{e.heading}<br />{e.heading2}</h2>
        <div className="peek">{e.cards.map(card => <article key={card.label}><span className="mono">{card.label}</span><h3>{card.title}</h3><p>{card.body}</p><i className="mini" aria-hidden="true" /></article>)}</div>
      </div></section>
    </main>
  );
}
