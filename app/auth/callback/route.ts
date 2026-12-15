import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createRouteSupabase } from "@/lib/supabase/server";
import { safeAuthPath } from "@/lib/auth-redirect";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const error = url.searchParams.get("error_description") ?? url.searchParams.get("error");
  const next = safeAuthPath(url.searchParams.get("next"));
  const login = new URL("/login", url);
  login.searchParams.set("next", next);
  const supabase = createRouteSupabase();

  function invalidLink() {
    login.searchParams.set("authError", "This confirmation link is invalid or has expired. Try logging in or contact support.");
    return NextResponse.redirect(login);
  }

  if (error) return invalidLink();

  if (code) {
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    if (exchangeError) return invalidLink();
  } else if (tokenHash && type) {
    const { error: verifyError } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash
    });
    if (verifyError) return invalidLink();
  } else {
    return invalidLink();
  }

  return NextResponse.redirect(new URL(next, url));
}
