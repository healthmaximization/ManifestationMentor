"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronDown, Layers3, Loader2, LockKeyhole, Minus, Sparkles, Download, X } from "lucide-react";
import BrandLogo from "@/components/brand-logo";
import { SUPPORT_EMAIL, SUPPORT_URL } from "@/lib/links";

const features = [
  ["Create custom subliminals", "One per account", "Unlimited"],
  ["Listen and view saved affirmations", true, true],
  ["Write or record your own affirmations", true, true],
  ["Generate affirmations with AI", false, true],
  ["Edit affirmations and re-export", false, true],
  ["Mix layers and custom music", false, true],
  ["Create playlists and download audio", false, true]
] as const;

function FeatureValue({ value }: { value: string | boolean }) {
  if (typeof value === "string") return <>{value}</>;
  return <span aria-label={value ? "Included" : "Not included"} className={value ? "pricing-included" : "pricing-excluded"}>
    {value ? <Check size={17} aria-hidden="true" /> : <Minus size={16} aria-hidden="true" />}
  </span>;
}

export default function StudioPricing({ signedIn, hasPro = false, onClose }: {
  signedIn: boolean; hasPro?: boolean; onClose?: () => void;
}) {
  const [period, setPeriod] = useState<"yearly" | "monthly">("yearly");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const yearly = period === "yearly";

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => element.close();
  }, []);

  async function checkout() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/billing/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: period })
      });
      const result = await response.json();
      if (!response.ok || !result.url) throw new Error(result.error || "Could not open Checkout.");
      window.location.assign(result.url);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not open Checkout.");
      setBusy(false);
    }
  }

  const content = <div className="studio-pricing">
    <header className="pricing-header">
      <Link href="/" className="pricing-brand"><BrandLogo size="small" /> Subliminal Academy</Link>
      {onClose ? <button className="secondary-button" onClick={onClose}><X size={16} /> Close</button> :
        <Link href="/studio" className="secondary-button"><ArrowLeft size={16} /> Studio</Link>}
    </header>
    <div className="pricing-body">
      <section className="pricing-intro" aria-labelledby="pricing-title">
        <h1 id="pricing-title">Subliminal Studio <em>Pro</em></h1>
        <p>Unlimited creations, editable affirmations, and full control over your audio.</p>
        <fieldset className="pricing-period" disabled={busy}>
          <legend className="pricing-sr-only">Billing period</legend>
          <label><input type="radio" name="studio-period" checked={!yearly} onChange={() => { setPeriod("monthly"); setError(""); }} /><span>Monthly</span></label>
          <label><input type="radio" name="studio-period" checked={yearly} onChange={() => { setPeriod("yearly"); setError(""); }} /><span>Yearly <small>Save 57%</small></span></label>
        </fieldset>
        <div className="pricing-amount" aria-live="polite">
          <strong key={period}>{yearly ? "$99" : "$19"}</strong>
          <span>USD / {yearly ? "year" : "month"}</span>
        </div>
        <div className="pricing-checkout">
          {hasPro ? <Link className="primary-button" href="/studio">Open Studio <ArrowRight size={18} /></Link> :
            signedIn ? <button className="primary-button" disabled={busy} onClick={() => void checkout()}>
              {busy ? "Opening Checkout…" : "Upgrade to Pro"}{busy ? <Loader2 className="spin" size={18} /> : <ArrowRight size={18} />}
            </button> :
              <Link className="primary-button" href="/login?next=%2Fpricing">Log in to upgrade <ArrowRight size={18} /></Link>}
          {error && <p className="pricing-error" role="alert">{error}</p>}
        </div>
        {!hasPro && <p className="pricing-billing-note"><LockKeyhole size={14} /> Billed {yearly ? "yearly" : "monthly"} through Stripe</p>}
        <ul className="pricing-pro-highlights">
          <li><Sparkles size={17} /> AI affirmations</li>
          <li><Layers3 size={17} /> Layered audio</li>
          <li><Download size={17} /> Unlimited exports</li>
        </ul>
        <a className="pricing-jump" href="#studio-plan-comparison">Compare Lite and Pro <ChevronDown size={16} /></a>
      </section>
      <section id="studio-plan-comparison" className="pricing-comparison" aria-labelledby="pricing-comparison-title">
        <h2 id="pricing-comparison-title">Compare plans</h2>
        <table>
          <thead><tr><th scope="col">Studio features</th><th scope="col">Lite <small>Free</small></th><th scope="col">Pro</th></tr></thead>
          <tbody>{features.map(([label, lite, pro]) => <tr key={label}>
            <th scope="row">{label}</th><td><FeatureValue value={lite} /></td><td><FeatureValue value={pro} /></td>
          </tr>)}</tbody>
        </table>
      </section>
      <footer className="pricing-footer">Have questions or need help? <a href={SUPPORT_URL}>{SUPPORT_EMAIL}</a></footer>
    </div>
  </div>;

  return onClose ? <dialog className="studio-pricing-dialog" ref={dialog} aria-labelledby="pricing-title" onCancel={(event) => {
    event.preventDefault();
    onClose();
  }}>{content}</dialog> : <main>{content}</main>;
}
