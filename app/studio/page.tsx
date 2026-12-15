import { createAdminSupabase, createServerSupabase } from "@/lib/supabase/server";
import { isOwner } from "@/lib/auth";
import { hasProductAccess } from "@/lib/access";
import SetupScreen from "@/components/setup-screen";
import SublimifyBuilder from "@/components/sublimify-builder";
import SublimifyLanding from "@/components/sublimify-landing";

export default async function StudioPage({ searchParams }: { searchParams?: { billing?: string; upgrade?: string } }) {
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
  const [hasPro, { data: customer }] = await Promise.all([
    hasProductAccess(admin, user),
    admin.from("studio_stripe_customers").select("customer_id").eq("user_id", user.id).maybeSingle()
  ]);
  const billing = searchParams?.billing;
  return <SublimifyBuilder userEmail={user.email ?? ""} owner={owner} hasPro={hasPro}
    showUpgrade={!hasPro && searchParams?.upgrade === "1"}
    hasBillingAccount={Boolean(customer)} billing={billing === "success" || billing === "canceled" ? billing : undefined} />;
}

export const dynamic = "force-dynamic";
