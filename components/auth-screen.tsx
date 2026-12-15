"use client";

import { useState } from "react";
import { Eye, EyeOff, Loader2, Mail } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import BrandLogo from "@/components/brand-logo";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { SUPPORT_URL } from "@/lib/links";
import Link from "next/link";
import { safeAuthPath } from "@/lib/auth-redirect";

export default function AuthScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedNext = searchParams.get("next");
  const nextPath = safeAuthPath(requestedNext);
  const initialMode = searchParams.get("authMode") === "signup" ? "signup" : "signin";
  const [mode, setMode] = useState<"signin" | "signup">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(searchParams.get("authError") ?? "");
  const [notice, setNotice] = useState(searchParams.get("authNotice") ?? "");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setNotice("");

    try {
      const supabase = createBrowserSupabase();
      const normalizedEmail = email.trim().toLowerCase();

      if (mode === "signin") {
        const { data, error: authError } = await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
        if (authError) {
          setError(authError.message === "Invalid login credentials" ? "No account found with this email/password. Create an account first, or check the password." : authError.message);
          return;
        }
        if (data.session) {
          router.push(nextPath);
          router.refresh();
        }
        return;
      }

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`
        }
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }
      if (data.session) {
        router.push(nextPath);
        router.refresh();
        return;
      }

      setNotice("Check your email to confirm your account. After confirming, you can log in and open the studio.");
      setMode("signin");
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : "Could not connect. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-panel">
        <div className="auth-card-top">
          <Link className="auth-card-brand" href="/"><BrandLogo /><strong>Subliminal Academy</strong></Link>
        </div>
        <h1>{mode === "signin" ? "Welcome back." : "Start creating."}</h1>
        <p>{mode === "signin" ? "Log in to start creating subliminals." : "Create your account and start building your first subliminal."}</p>
        <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
          <button className={mode === "signin" ? "active" : ""} onClick={() => setMode("signin")} type="button" role="tab" aria-selected={mode === "signin"}>
            Existing account
          </button>
          <button className={mode === "signup" ? "active" : ""} onClick={() => setMode("signup")} type="button" role="tab" aria-selected={mode === "signup"}>
            New account
          </button>
        </div>
        <form onSubmit={submit} className="auth-form">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value.trim())}
            placeholder="you@example.com"
            required
          />
          <label htmlFor="password">Password</label>
          <div className="password-field">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={mode === "signin" ? "Your password" : "Create a strong password"}
              minLength={6}
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              required
            />
            <button type="button" onClick={() => setShowPassword((current) => !current)} title="Toggle password visibility" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}>
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          <button type="submit" disabled={loading}>
            {loading && <Loader2 className="spin" size={17} />}
            {loading ? "Working..." : mode === "signin" ? "Enter studio" : "Create free account"}
          </button>
        </form>
        {notice && <p className="notice" role="status" aria-live="polite">{notice}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <a className="auth-contact" href={SUPPORT_URL}>
          <Mail size={15} />
          Contact support
        </a>
      </section>
    </main>
  );
}
