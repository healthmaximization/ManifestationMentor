import { createServerSupabase } from "@/lib/supabase/server";
import { isOwner } from "@/lib/auth";
import AppShell from "@/components/app-shell";
import { redirect } from "next/navigation";
import SetupScreen from "@/components/setup-screen";

export default async function ManifestationAppPage() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return <SetupScreen />;
  }

  const supabase = createServerSupabase();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=%2Fmanifestation%2Fapp");
  }

  const { data: conversations } = await supabase
    .from("manifestation_conversations")
    .select("*")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false });

  return (
    <AppShell
      userEmail={user.email ?? ""}
      owner={isOwner(user.email)}
      initialConversations={conversations ?? []}
    />
  );
}

export const dynamic = "force-dynamic";
