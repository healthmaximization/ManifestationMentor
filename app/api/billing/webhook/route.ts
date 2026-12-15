import type Stripe from "stripe";
import { stripeClient, syncStripeSubscription } from "@/lib/billing";

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("Missing Stripe signature.", { status: 400 });
  let event: Stripe.Event;
  const stripe = stripeClient();
  try {
    event = stripe.webhooks.constructEvent(await request.text(), signature, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch {
    return new Response("Invalid Stripe signature.", { status: 400 });
  }

  try {
    switch (event.type) {
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
      case "customer.subscription.paused":
      case "customer.subscription.resumed": {
        const snapshot = event.data.object;
        if (snapshot.metadata?.product !== "subliminal_studio") break;
        const subscription = await stripe.subscriptions.retrieve(snapshot.id);
        await syncStripeSubscription(subscription, event.created);
        break;
      }
    }
    return Response.json({ received: true });
  } catch (error) {
    console.error("Studio Stripe webhook failed", error);
    return new Response("Could not sync subscription.", { status: 500 });
  }
}
