import BrandLogo from "@/components/brand-logo";
import { SUPPORT_URL } from "@/lib/links";

export default function SetupScreen() {
  return (
    <main className="auth-page">
      <section className="auth-panel setup-panel">
        <BrandLogo />
        <h1>Studio unavailable</h1>
        <p>Please try again shortly.</p>
        <a className="auth-contact" href={SUPPORT_URL}>Contact support</a>
      </section>
    </main>
  );
}
