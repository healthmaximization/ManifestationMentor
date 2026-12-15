# AI Manifestation Advisor

A Next.js app for an AI manifestation coach with owner-only training controls, Supabase persistence, and OpenRouter chat completion.

## Setup

1. Create a Supabase project and run `supabase/schema.sql` in the SQL editor.
2. Create a storage bucket named `training-files`.
3. In Supabase Auth, enable the Email provider. Keep "Confirm email" on for production accounts.
4. Add these redirect URLs in Supabase Auth:

```text
http://localhost:3000/auth/callback
https://your-vercel-domain.vercel.app/auth/callback
https://subliminal-academy.com/auth/callback
```

5. Copy `.env.example` to `.env.local` and fill in the values.
6. Run:

```bash
npm install
npm run dev
```

The owner account is hard-coded as `jelmer.huysmans123@gmail.com` in `lib/config.ts`.

## OpenRouter

The default model is `nvidia/nemotron-3-ultra-550b-a55b:free`. You can override it with `OPENROUTER_MODEL`.
If OpenRouter removes a configured model, the app automatically falls back to the current free defaults.
For Subliminal Studio generations, you can also set task-specific model overrides.

```text
OPENROUTER_API_KEY=your_openrouter_key
OPENROUTER_MODEL=nvidia/nemotron-3-ultra-550b-a55b:free
OPENROUTER_IDEA_MODEL=nvidia/nemotron-3-ultra-550b-a55b:free
OPENROUTER_AFFIRMATION_MODEL=google/gemma-4-31b-it:free
```

## Stripe billing

1. Run `supabase/studio-stripe.sql` once in the existing Supabase SQL Editor. It creates private billing tables. For a fresh install, run it after `supabase/schema.sql`.
2. In Stripe, check the two recurring USD prices against the IDs in `.env.example`. Studio Pro costs $19/month or $99/year. Activate [Customer portal](https://dashboard.stripe.com/settings/billing/portal) with payment method updates, invoice history and cancellation at period end. Configure these Studio prices if you enable plan switching.
3. Create a [Stripe webhook destination](https://dashboard.stripe.com/webhooks) for events on **Your account**, with **Snapshot** payloads. Use `https://www.subliminal-academy.com/api/billing/webhook` and subscribe to:

   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `customer.subscription.paused`
   - `customer.subscription.resumed`

4. Set `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (the destination's signing secret), and `NEXT_PUBLIC_SITE_URL=https://www.subliminal-academy.com` in Vercel Production. Check that `SUPABASE_SERVICE_ROLE_KEY` is set. The price IDs have defaults and can be overridden with `STRIPE_PRICE_MONTHLY` and `STRIPE_PRICE_YEARLY`. Keep the Stripe key, webhook secret and prices in the same Stripe mode.
5. Redeploy, then test on the configured domain with a regular Studio account. In an isolated test deployment, use test-mode credentials and two test prices with the same amounts, plus a separate test Supabase project. Verify that checkout grants Pro, Manage billing opens the portal, and ending the subscription revokes Pro.

The Stripe subscription is linked to the signed-in Supabase user ID. Active subscriptions unlock Pro after webhook processing. Cancellation at period end keeps Pro until the subscription ends. The studio ignores legacy Skool memberships. The owner retains access.

## Sublimify

Run `supabase/studio-projects.sql` before deploying the Studio library update. It records existing custom creations for the Lite limit and installs the project save function. It leaves existing projects and scripts in place.

Subliminal Studio lives at:

```text
/studio
```

Run the latest `supabase/schema.sql` again after pulling this version. It adds `subliminal_generation_config`, which stores the owner-editable affirmation and idea prompts.

AI affirmation and idea generation use OpenRouter. Text-to-speech narrator audio uses Google Cloud Text-to-Speech through the server route at `/api/sublimify/tts`.

Add this in Vercel when you enable Google Cloud TTS:

```text
GOOGLE_TTS_API_KEY=your_google_cloud_api_key
```

Optional tuning values:

```text
GOOGLE_TTS_VOICE=en-US-Standard-J
GOOGLE_TTS_LANGUAGE_CODE=en-US
GOOGLE_TTS_SPEAKING_RATE=0.92
GOOGLE_TTS_PITCH=-2
```
