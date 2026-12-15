import { isOwner } from "@/lib/auth";
import { billingOrigin, stripeClient, stripePrices } from "@/lib/billing";
import { createAdminSupabase, createRouteSupabase } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = createRouteSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email || !user.email_confirmed_at) {
    return Response.json({ error: "Log in with a confirmed email to manage billing." }, { status: 401 });
  }

  const action: unknown = (await request.json().catch(() => null))?.action;
  if (action !== "monthly" && action !== "yearly" && action !== "portal") {
    return Response.json({ error: "Select a valid billing option." }, { status: 400 });
  }

  try {
    const stripe = stripeClient();
    const requestOrigin = request.headers.get("origin");
    const origin = billingOrigin(requestOrigin);
    if (requestOrigin !== origin) {
      return Response.json({ error: "Open the studio on its billing domain to continue." }, { status: 403 });
    }
    const admin = createAdminSupabase();
    const { data: saved, error: lookupError } = await admin.from("studio_stripe_customers")
      .select("customer_id").eq("user_id", user.id).maybeSingle();
    if (lookupError) throw lookupError;
    let customerId = saved?.customer_id;

    const openPortal = async (customer: string) => {
      const portal = await stripe.billingPortal.sessions.create({ customer, return_url: origin + "/studio" });
      return Response.json({ url: portal.url });
    };
    if (action === "portal") {
      return customerId ? await openPortal(customerId) : Response.json({ error: "There is no Stripe billing account yet." }, { status: 404 });
    }
    if (isOwner(user.email)) {
      return Response.json({ error: "The owner account already has access." }, { status: 409 });
    }
    const price = await stripe.prices.retrieve(stripePrices[action]);
    if (!price.active || price.currency !== "usd" || price.unit_amount !== (action === "monthly" ? 1900 : 9900)
      || price.recurring?.interval !== (action === "monthly" ? "month" : "year") || price.recurring.interval_count !== 1) {
      throw new Error("The Stripe price does not match the Studio plan.");
    }

    if (!customerId) {
      const customer = await stripe.customers.create({ email: user.email, metadata: { studio_user_id: user.id } },
        { idempotencyKey: "studio-customer-" + user.id });
      customerId = customer.id;
      const { error } = await admin.from("studio_stripe_customers").upsert({ user_id: user.id, customer_id: customerId }, { onConflict: "user_id" });
      if (error) throw error;
    }
    for await (const subscription of stripe.subscriptions.list({ customer: customerId, status: "all" })) {
      if (subscription.metadata.product === "subliminal_studio"
        && !["canceled", "incomplete_expired"].includes(subscription.status)) return await openPortal(customerId);
    }
    const existing = await stripe.checkout.sessions.list({ customer: customerId, status: "open", limit: 10 });
    const openSessions = existing.data.filter((session) => session.metadata?.product === "subliminal_studio");
    const matching = openSessions.find((session) => session.metadata?.studio_plan === action);
    if (matching?.url) return Response.json({ url: matching.url });
    for (const session of openSessions) await stripe.checkout.sessions.expire(session.id);

    const metadata = { product: "subliminal_studio", studio_user_id: user.id, studio_plan: action };
    const checkout = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: "subscription",
      adaptive_pricing: { enabled: false },
      line_items: [{ price: price.id, quantity: 1 }],
      metadata,
      client_reference_id: user.id,
      subscription_data: { metadata },
      success_url: origin + "/studio?billing=success",
      cancel_url: origin + "/studio?billing=canceled"
    }, { idempotencyKey: `studio-checkout-${customerId}-${action}-${Math.floor(Date.now() / 30000)}` });
    if (!checkout.url || checkout.status !== "open") throw new Error("Stripe Checkout session is unavailable.");
    return Response.json({ url: checkout.url });
  } catch (error) {
    console.error("Studio billing session failed", error);
    return Response.json({ error: "Billing is temporarily unavailable. Please try again or contact support." }, { status: 503 });
  }
}
