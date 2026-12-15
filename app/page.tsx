import SublimifyLanding from "@/components/sublimify-landing";
import { createAdminSupabase, createServerSupabase } from "@/lib/supabase/server";
import { hasProductAccess } from "@/lib/access";

export default async function HomePage() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return <SublimifyLanding />;
  }

  const supabase = createServerSupabase();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  const hasPro = user ? await hasProductAccess(createAdminSupabase(), user) : false;
  return <SublimifyLanding userEmail={user?.email ?? ""} hasPro={hasPro} />;
}

export const dynamic = "force-dynamic";
