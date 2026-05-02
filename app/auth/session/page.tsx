"use client";
import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase";

export default function SessionPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const accessToken = searchParams.get("access_token");
    const refreshToken = searchParams.get("refresh_token");
    const next = searchParams.get("next") ?? "/dashboard";

    if (!accessToken || !refreshToken) {
      router.replace("/login?error=auth_callback_failed");
      return;
    }

    const supabase = getSupabaseBrowserClient();
    supabase.auth
      .setSession({ access_token: accessToken, refresh_token: refreshToken })
      .then(({ error }: any) => {
        if (error) {
          router.replace("/login?error=auth_callback_failed");
        } else {
          router.replace(next);
        }
      });
  }, []);

  return (
    <div className="flex items-center justify-center h-screen bg-background">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        <span className="text-sm text-muted-foreground">Signing you in...</span>
      </div>
    </div>
  );
}
