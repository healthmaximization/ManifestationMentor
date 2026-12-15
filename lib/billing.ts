import Stripe from "stripe";
import { createAdminSupabase } from "@/lib/supabase/server";

export const stripePrices = {
  monthly: process.env.STRIPE_PRICE_MONTHLY ?? "price_1UmrlRRMkQ4lHjUTQApmzGrQ",
  yearly: process.env.STRIPE_PRICE_YEARLY ?? "price_1UmrlRRMkQ4lHjUTmpWVLb3y"
};

export function stripeClient() {
  if (!process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_WEBHOOK_SECRET) {
    throw new Error("Stripe billing is not configured.");
  }
  return new Stripe(process.env.STRIPE_SECRET_KEY);
}

export function billingOrigin(requestOrigin: string | null) {
  const productionOrigin = "https://www.subliminal-academy.com";
  if (requestOrigin === productionOrigin) return productionOrigin;
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!configured) return productionOrigin;
  const url = new URL(configured.includes("://") ? configured : `https://${configured}`);
  if (url.protocol === "https:" || (url.protocol === "http:" && url.hostname === "localhost")) return url.origin;
  throw new Error("Invalid billing site URL.");
}

export async function syncStripeSubscription(subscription: Stripe.Subscription, eventTime: number) {
  const userId = subscription.metadata.studio_user_id;
  if (!userId || subscription.metadata.product !== "subliminal_studio") return;
  const priceIds = Object.values(stripePrices);
  const active = !subscription.pause_collection && ["active", "trialing"].includes(subscription.status)
    && subscription.items.data.some((item) => priceIds.includes(item.price.id));
  const customerId = typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id;
  const admin = createAdminSupabase();
  const { data: customer, error: customerError } = await admin.from("studio_stripe_customers")
    .select("user_id").eq("customer_id", customerId).maybeSingle();
  if (customerError) throw customerError;
  if (!customer) throw new Error("Studio Stripe customer mapping is missing.");
  if (customer.user_id !== userId) throw new Error("Studio Stripe customer mapping does not match the subscription.");
  const { error } = await admin.rpc("sync_studio_stripe_subscription", {
    p_subscription_id: subscription.id,
    p_user_id: userId,
    p_active: active,
    p_status: subscription.status,
    p_event_time: eventTime
  });
  if (error) throw error;
}
