"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Crown, Headphones, Layers3, Mail, Sparkles, Wand2 } from "lucide-react";
import BrandLogo from "@/components/brand-logo";
import { SUPPORT_URL } from "@/lib/links";

const steps = [
  { icon: Sparkles, title: "Choose the topic", text: "Start with the subject you want your subliminal to focus on." },
  { icon: Wand2, title: "Create affirmations", text: "Generate, paste, or record clear affirmations for that topic." },
  { icon: Layers3, title: "Shape the audio", text: "Choose voice, binaural beats, background sound, or your own music." },
  { icon: Headphones, title: "Save your subliminal", text: "Keep your finished audio in your private studio and unlock downloads with Pro." }
];

const previewTopics = [
  "I want a slim waist",
  "I want clear glowing skin",
  "I want a loving relationship",
  "I want better money habits",
  "I want deep restorative sleep",
  "I want social confidence",
  "I want a fit healthy body",
  "I want unshakable self worth"
];

export default function SublimifyLanding({ userEmail = "", accountLabel = "", hasPro = false }: { userEmail?: string; accountLabel?: string; hasPro?: boolean }) {
  const [topicIndex, setTopicIndex] = useState(0);
  const [typedTopic, setTypedTopic] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const signedIn = Boolean(userEmail);
  const displayAccount = accountLabel.trim() || userEmail;
  const initials = displayAccount.replace(/^@/, "").slice(0, 2).toUpperCase() || "SA";

  useEffect(() => {
    const currentTopic = previewTopics[topicIndex];
    const doneTyping = typedTopic === currentTopic;
    const doneDeleting = typedTopic === "";
    const delay = doneTyping && !deleting ? 1400 : deleting ? 42 : 72;

    const timer = window.setTimeout(() => {
      if (doneTyping && !deleting) {
        setDeleting(true);
        return;
      }

      if (doneDeleting && deleting) {
        setDeleting(false);
        setTopicIndex((current) => (current + 1) % previewTopics.length);
        return;
      }

      setTypedTopic((current) => (
        deleting ? current.slice(0, -1) : currentTopic.slice(0, current.length + 1)
      ));
    }, delay);

    return () => window.clearTimeout(timer);
  }, [deleting, topicIndex, typedTopic]);

  return (
    <main className="sublimify-landing">
      <div className={leaving ? "page-transition active" : "page-transition"} aria-hidden="true" />
      <header className="landing-nav">
        <div className="minimal-brand" aria-label="Subliminal Academy">
          <BrandLogo size="small" />
          <strong>Subliminal Academy</strong>
        </div>
        {signedIn ? (
          <div className="landing-account-actions">
            <Link className="landing-account-button" href="/studio" onClick={() => setLeaving(true)} aria-label="Open your Subliminal Studio account">
              <span className="avatar">{initials}</span>
              <span className="account-email">{displayAccount}</span>
              <span className={hasPro ? "plan-badge pro" : "plan-badge free"}>
                {hasPro ? <Crown size={13} /> : null}
                {hasPro ? "PRO" : "LITE"}
              </span>
            </Link>
            {!hasPro && (
              <Link className="primary-button account-upgrade-button" href="/studio?upgrade=1" onClick={() => setLeaving(true)} aria-label="Upgrade to Pro">
                <Crown size={16} aria-hidden="true" /> Upgrade
              </Link>
            )}
          </div>
        ) : (
          <Link className="secondary-button landing-login-button" href="/login?next=%2Fstudio" onClick={() => setLeaving(true)}>
            Log in
          </Link>
        )}
      </header>

      <section className="sublimify-public-hero" aria-labelledby="landing-title">
        <div className="landing-copy">
          <span className="landing-eyebrow">Subliminal creation, simplified</span>
          <h1 id="landing-title">Make a complete subliminal in a few simple steps.</h1>
          <p>
            Turn a topic into affirmations, voice, background audio, binaural beats, and a finished audio file without a messy timeline or complicated editor.
          </p>
          <div className="landing-actions">
            <Link className="primary-button landing-primary" href={signedIn ? "/studio" : "/login?next=%2Fstudio&authMode=signup"} onClick={() => setLeaving(true)}>
              {signedIn ? "Open my studio" : "Get started for free"} <ArrowRight size={18} />
            </Link>
            {!signedIn && (
              <Link className="secondary-button landing-secondary" href="/login?next=%2Fstudio" onClick={() => setLeaving(true)}>
                Already have an account?
              </Link>
            )}
          </div>
        </div>

        <div className="subliminal-preview" aria-hidden="true">
          <div className="preview-topline">
            <span />
            <strong className="typing-title">{typedTopic}</strong>
            <small>04:00</small>
          </div>
          <div className="wave-stack">
            {Array.from({ length: 34 }).map((_, index) => (
              <i key={index} style={{ height: `${22 + ((index * 17) % 58)}px` }} />
            ))}
          </div>
        </div>
      </section>

      <section className="landing-steps" aria-label="How it works">
        {steps.map((step, index) => (
          <article key={step.title}>
            <div className="step-icon"><step.icon size={20} /><span>0{index + 1}</span></div>
            <h2>{step.title}</h2>
            <p>{step.text}</p>
          </article>
        ))}
      </section>

      <section className="landing-proof">
        <div>
          <CheckCircle2 size={20} />
          <span>Record your own voice or import existing subliminal audio</span>
        </div>
        <div>
          <CheckCircle2 size={20} />
          <span>Guided step-by-step creation without a complicated audio editor</span>
        </div>
      </section>

      <footer className="landing-contact">
        <span>Need help or have a question?</span>
        <a href={SUPPORT_URL}>
          <Mail size={16} />
          Contact support
        </a>
      </footer>
    </main>
  );
}
