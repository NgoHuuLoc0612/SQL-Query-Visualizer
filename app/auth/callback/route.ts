import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const next = requestUrl.searchParams.get("next") ?? "/dashboard";

  if (!code) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false } }
  );

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.session) {
    return NextResponse.redirect(
      new URL("/login?error=auth_callback_failed", request.url)
    );
  }

  // Pass tokens to client via URL hash so browser Supabase client can pick them up
  const redirectUrl = new URL("/auth/session", request.url);
  redirectUrl.searchParams.set("access_token", data.session.access_token);
  redirectUrl.searchParams.set("refresh_token", data.session.refresh_token);
  redirectUrl.searchParams.set("next", next);

  return NextResponse.redirect(redirectUrl);
}
