import { createAdminSupabase, createServerSupabase } from "@/lib/supabase/server";
import { isOwner } from "@/lib/auth";
import { hasProductAccess } from "@/lib/access";
import { stripeClient, syncStripeSubscription } from "@/lib/billing";
import SetupScreen from "@/components/setup-screen";
import SublimifyBuilder from "@/components/sublimify-builder";
import SublimifyLanding from "@/components/sublimify-landing";

export default async function StudioPage({ searchParams }: { searchParams?: { billing?: string; upgrade?: string; session_id?: string } }) {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return <SetupScreen />;
  }

  const supabase = createServerSupabase();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    return <SublimifyLanding />;
  }

  const owner = isOwner(user.email);
  const admin = createAdminSupabase();
  const { data: customer } = await admin.from("studio_stripe_customers").select("customer_id").eq("user_id", user.id).maybeSingle();
  let hasPro = await hasProductAccess(admin, user);
  const sessionId = searchParams?.session_id;
  if (!hasPro && customer && searchParams?.billing === "success" && typeof sessionId === "string" && /^cs_[a-zA-Z0-9_]+$/.test(sessionId)) {
    try {
      const stripe = stripeClient();
      const session = await stripe.checkout.sessions.retrieve(sessionId, { expand: ["subscription"] });
      if (session.status === "complete" && session.mode === "subscription"
        && (session.payment_status === "paid" || session.payment_status === "no_payment_required")
        && session.client_reference_id === user.id && session.customer === customer.customer_id
        && session.subscription && typeof session.subscription !== "string"
        && session.subscription.metadata.studio_user_id === user.id) {
        await syncStripeSubscription(session.subscription, session.created);
        hasPro = await hasProductAccess(admin, user);
      }
    } catch (error) {
      console.error("Could not reconcile Studio checkout return", error);
    }
  }
  const billing = searchParams?.billing;
  return <SublimifyBuilder userEmail={user.email ?? ""} owner={owner} hasPro={hasPro}
    showUpgrade={!hasPro && searchParams?.upgrade === "1"}
    hasBillingAccount={Boolean(customer)} billing={billing === "success" || billing === "canceled" ? billing : undefined} />;
}

export const dynamic = "force-dynamic";
