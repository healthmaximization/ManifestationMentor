import StudioPricing from "@/components/studio-pricing";
import { hasProductAccess } from "@/lib/access";
import { createAdminSupabase, createServerSupabase } from "@/lib/supabase/server";

export default async function PricingPage() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return <StudioPricing signedIn={false} />;
  }
  const { data: { user } } = await createServerSupabase().auth.getUser();
  const hasPro = user ? await hasProductAccess(createAdminSupabase(), user) : false;
  return <StudioPricing signedIn={Boolean(user)} hasPro={hasPro} />;
}

export const dynamic = "force-dynamic";
