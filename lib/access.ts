import { isOwner } from "@/lib/auth";

type SupabaseLike = {
  from: (table: string) => any;
};

export async function hasProductAccess(
  supabase: SupabaseLike,
  user: { id: string; email?: string | null },
  _productKey?: string
) {
  if (isOwner(user.email)) return true;

  const { data } = await supabase
    .from("studio_stripe_subscriptions")
    .select("subscription_id")
    .eq("user_id", user.id)
    .eq("active", true)
    .limit(1)
    .maybeSingle();

  return Boolean(data);
}
