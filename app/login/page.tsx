"use client";
import React, { useState, useCallback, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/form-elements";
import { Badge } from "@/components/ui/badge";
import {
  signInWithEmail,
  signUpWithEmail,
  signInWithGithub,
  signInWithGoogle,
  getSupabaseBrowserClient,
  getAuthCallbackError,
} from "@/lib/supabase";
import {
  Zap, Github, Mail, Lock, Eye, EyeOff, Loader2,
  ArrowRight, Chrome, Sparkles, GitMerge, Database,
  BarChart2, ArrowLeft, CheckCircle2, AlertCircle, ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/components/ui/toaster";

type Mode = "signin" | "signup" | "forgot" | "forgot_sent";

function validateEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function getPasswordStrength(pw: string): { score: number; label: string; color: string } {
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (score <= 1) return { score, label: "Weak", color: "bg-red-500" };
  if (score === 2) return { score, label: "Fair", color: "bg-orange-400" };
  if (score === 3) return { score, label: "Good", color: "bg-yellow-400" };
  if (score === 4) return { score, label: "Strong", color: "bg-emerald-400" };
  return { score, label: "Very strong", color: "bg-emerald-500" };
}

const FEATURES = [
  { icon: <GitMerge size={15} className="text-indigo-400" />, title: "Interactive Flow Diagrams", desc: "SQL execution plans rendered as draggable node graphs" },
  { icon: <Sparkles size={15} className="text-amber-400" />, title: "AI-Powered Optimization", desc: "Gemini Pro spots bottlenecks and rewrites slow queries" },
  { icon: <Database size={15} className="text-violet-400" />, title: "Schema Context", desc: "Feed your schema so AI gives accurate recommendations" },
  { icon: <BarChart2 size={15} className="text-emerald-400" />, title: "Query History", desc: "Every run saved and searchable — never lose a query" },
];

function FieldError({ msg }: { msg?: string }) {
  if (!msg) return null;
  return (
    <p className="flex items-center gap-1 text-[11px] text-red-400 mt-1">
      <AlertCircle size={10} /> {msg}
    </p>
  );
}

function StrengthBar({ password }: { password: string }) {
  if (!password) return null;
  const { score, label, color } = getPasswordStrength(password);
  return (
    <div className="mt-2 space-y-1">
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className={cn("h-1 flex-1 rounded-full transition-all duration-300", i <= score ? color : "bg-border")} />
        ))}
      </div>
      <p className="text-[10px] text-muted-foreground">{label}</p>
    </div>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const [mode, setMode] = useState<Mode>("signin");

  // Show error from OAuth callback redirect
  useEffect(() => {
    const errMsg = getAuthCallbackError(searchParams);
    if (errMsg) toast({ title: "Sign-in failed", description: errMsg, variant: "destructive" });
  }, []);

  // Handle implicit flow: Supabase redirects to /login#access_token=...
  useEffect(() => {
    if (typeof window === "undefined") return;
    const hash = window.location.hash;
    if (!hash.includes("access_token")) return;
    const params = new URLSearchParams(hash.replace("#", ""));
    const accessToken = params.get("access_token");
    const refreshToken = params.get("refresh_token");
    if (!accessToken || !refreshToken) return;
    const supabase = getSupabaseBrowserClient();
    supabase.auth
      .setSession({ access_token: accessToken, refresh_token: refreshToken })
      .then(({ error }: any) => {
        if (!error) router.replace("/dashboard");
      });
  }, []);

  const [animating, setAnimating] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [emailErr, setEmailErr] = useState("");
  const [passwordErr, setPasswordErr] = useState("");
  const [confirmErr, setConfirmErr] = useState("");

  const [isLoading, setIsLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<"github" | "google" | null>(null);

  const lastAttempt = useRef(0);
  const attemptCount = useRef(0);

  const switchMode = useCallback((next: Mode) => {
    setAnimating(true);
    setTimeout(() => {
      setMode(next);
      setEmail(""); setPassword(""); setConfirmPassword("");
      setEmailErr(""); setPasswordErr(""); setConfirmErr("");
      setShowPassword(false); setShowConfirm(false);
      setAnimating(false);
    }, 150);
  }, []);

  const validate = useCallback((): boolean => {
    let ok = true;
    if (!validateEmail(email)) { setEmailErr("Enter a valid email address"); ok = false; } else setEmailErr("");
    if (mode === "forgot") return ok;
    if (password.length < 8) { setPasswordErr("Password must be at least 8 characters"); ok = false; } else setPasswordErr("");
    if (mode === "signup" && password !== confirmPassword) { setConfirmErr("Passwords do not match"); ok = false; } else setConfirmErr("");
    return ok;
  }, [email, password, confirmPassword, mode]);

  const checkRateLimit = useCallback((): boolean => {
    const now = Date.now();
    if (now - lastAttempt.current < 1000) return false;
    if (attemptCount.current >= 5 && now - lastAttempt.current < 60_000) {
      toast({ title: "Too many attempts", description: "Wait a minute before trying again", variant: "destructive" });
      return false;
    }
    if (now - lastAttempt.current > 60_000) attemptCount.current = 0;
    lastAttempt.current = now;
    attemptCount.current++;
    return true;
  }, [toast]);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate() || !checkRateLimit()) return;
    setIsLoading(true);
    try {
      if (mode === "forgot") {
        const supabase = getSupabaseBrowserClient();
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
        });
        if (error) throw error;
        switchMode("forgot_sent");
        return;
      }
      if (mode === "signin") {
        const { error } = await signInWithEmail(email.trim(), password);
        if (error) {
          if (error.message.includes("Invalid login credentials")) {
            setEmailErr("Invalid email or password"); setPasswordErr(" ");
          } else if (error.message.includes("Email not confirmed")) {
            toast({ title: "Email not confirmed", description: "Check your inbox and click the confirmation link", variant: "destructive" });
          } else throw error;
          return;
        }
        toast({ title: "Welcome back!", variant: "success" as any });
        router.push("/dashboard");
        return;
      }
      if (mode === "signup") {
        const { error, data } = await signUpWithEmail(email.trim(), password);
        if (error) {
          if (error.message.includes("already registered")) setEmailErr("An account with this email already exists");
          else throw error;
          return;
        }
        if (data.session) {
          toast({ title: "Account created!", variant: "success" as any });
          router.push("/dashboard");
        } else {
          toast({ title: "Almost there!", description: "Check your email and confirm your account", variant: "success" as any });
          switchMode("signin");
        }
      }
    } catch (err: any) {
      toast({ title: "Something went wrong", description: err.message, variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [mode, email, password, validate, checkRateLimit, router, toast, switchMode]);

  const handleOAuth = useCallback(async (provider: "github" | "google") => {
    setOauthLoading(provider);
    try {
      const fn = provider === "github" ? signInWithGithub : signInWithGoogle;
      const { error } = await fn() as any;
      if (error) throw error;
    } catch (err: any) {
      toast({ title: `${provider} login failed`, description: err.message, variant: "destructive" });
      setOauthLoading(null);
    }
  }, [toast]);

  useEffect(() => { if (emailErr) setEmailErr(""); }, [email]);
  useEffect(() => { if (passwordErr && passwordErr !== " ") setPasswordErr(""); }, [password]);
  useEffect(() => { if (confirmErr) setConfirmErr(""); }, [confirmPassword]);

  return (
    <div className="flex min-h-screen bg-background">
      {/* Left panel */}
      <div className="hidden lg:flex flex-col w-[500px] shrink-0 bg-card border-r border-border relative overflow-hidden p-10">
        <div className="absolute inset-0 bg-grid-pattern bg-[size:32px_32px] opacity-100 pointer-events-none" />
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent" />
        <div className="absolute -top-32 -left-32 w-64 h-64 bg-primary/5 rounded-full blur-3xl" />
        <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-indigo-500/5 rounded-full blur-3xl" />
        <div className="relative flex items-center gap-3 mb-12">
          <div className="w-10 h-10 rounded-xl bg-primary/20 border border-primary/30 flex items-center justify-center">
            <Zap size={18} className="text-primary" />
          </div>
          <div>
            <span className="font-display font-bold text-lg text-foreground tracking-tight">SQL<span className="text-primary">Viz</span></span>
            <p className="text-[11px] text-muted-foreground mt-0.5">Query Visualizer & AI Optimizer</p>
          </div>
        </div>
        <div className="relative mb-10">
          <h1 className="font-display font-bold text-3xl text-foreground leading-tight">Understand your<br />SQL at a glance</h1>
          <p className="text-muted-foreground mt-3 text-sm leading-relaxed">Transform complex SQL queries into beautiful interactive diagrams. Get AI-powered optimization suggestions powered by Gemini Pro.</p>
        </div>
        <div className="relative space-y-5 flex-1">
          {FEATURES.map((f, i) => (
            <div key={i} className="flex gap-3">
              <div className="w-8 h-8 rounded-lg bg-secondary/80 border border-border flex items-center justify-center shrink-0 mt-0.5">{f.icon}</div>
              <div>
                <p className="text-sm font-semibold text-foreground">{f.title}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{f.desc}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="relative mt-8 pt-8 border-t border-border">
          <p className="text-[10px] text-muted-foreground/60 uppercase tracking-wider font-semibold mb-3">Built with</p>
          <div className="flex flex-wrap gap-1.5">
            {["Next.js 14", "Supabase", "Gemini Pro", "React Flow", "Tailwind CSS", "Monaco Editor"].map((t) => (
              <Badge key={t} variant="outline" className="text-[10px]">{t}</Badge>
            ))}
          </div>
        </div>
      </div>

      {/* Right auth panel */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-10">
        <div className={cn("w-full max-w-[380px] space-y-5 transition-all duration-150", animating ? "opacity-0 translate-y-2" : "opacity-100 translate-y-0")}>
          {/* Mobile logo */}
          <div className="flex lg:hidden items-center gap-2 mb-8">
            <div className="w-8 h-8 rounded-lg bg-primary/20 border border-primary/30 flex items-center justify-center"><Zap size={14} className="text-primary" /></div>
            <span className="font-display font-bold text-base text-foreground">SQL<span className="text-primary">Viz</span></span>
          </div>

          {mode === "forgot_sent" ? (
            /* ── Forgot sent confirmation ── */
            <div className="text-center space-y-4 py-6">
              <div className="w-14 h-14 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto">
                <CheckCircle2 size={26} className="text-emerald-400" />
              </div>
              <div>
                <h2 className="font-display font-bold text-xl text-foreground">Check your inbox</h2>
                <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                  We sent a reset link to <span className="text-foreground font-medium">{email}</span>. The link expires in 1 hour.
                </p>
              </div>
              <Button variant="outline" className="gap-2" onClick={() => switchMode("signin")}>
                <ArrowLeft size={13} /> Back to sign in
              </Button>
              <p className="text-xs text-muted-foreground">
                Didn't receive it?{" "}
                <button onClick={() => switchMode("forgot")} className="text-primary hover:underline">Try again</button>
              </p>
            </div>
          ) : (
            <>
              {mode === "forgot" && (
                <button onClick={() => switchMode("signin")} className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
                  <ArrowLeft size={12} /> Back to sign in
                </button>
              )}

              <div>
                <h2 className="font-display font-bold text-2xl text-foreground">
                  {mode === "signin" && "Welcome back"}
                  {mode === "signup" && "Create account"}
                  {mode === "forgot" && "Reset password"}
                </h2>
                <p className="text-sm text-muted-foreground mt-1.5">
                  {mode === "signin" && "Sign in to access your query history and AI analysis"}
                  {mode === "signup" && "Start visualizing your SQL queries for free"}
                  {mode === "forgot" && "Enter your email and we'll send you a reset link"}
                </p>
              </div>

              {(mode === "signin" || mode === "signup") && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <Button variant="outline" className="h-10 gap-2 text-sm" onClick={() => handleOAuth("github")} disabled={!!oauthLoading || isLoading}>
                      {oauthLoading === "github" ? <Loader2 size={14} className="animate-spin" /> : <Github size={14} />}
                      GitHub
                    </Button>
                    <Button variant="outline" className="h-10 gap-2 text-sm" onClick={() => handleOAuth("google")} disabled={!!oauthLoading || isLoading}>
                      {oauthLoading === "google" ? <Loader2 size={14} className="animate-spin" /> : <Chrome size={14} />}
                      Google
                    </Button>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-px bg-border" />
                    <span className="text-xs text-muted-foreground">or continue with email</span>
                    <div className="flex-1 h-px bg-border" />
                  </div>
                </>
              )}

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {/* Email */}
                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-xs">Email address</Label>
                  <div className="relative">
                    <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="email" type="email" placeholder="you@example.com"
                      className={cn("pl-9 h-10 text-sm", emailErr && "border-red-500/50 focus-visible:ring-red-500/30")}
                      value={email} onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email" autoFocus disabled={isLoading}
                    />
                  </div>
                  <FieldError msg={emailErr} />
                </div>

                {/* Password */}
                {mode !== "forgot" && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="password" className="text-xs">Password</Label>
                      {mode === "signin" && (
                        <button type="button" className="text-xs text-primary hover:underline" onClick={() => switchMode("forgot")}>
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="password" type={showPassword ? "text" : "password"}
                        placeholder={mode === "signup" ? "Min. 8 characters" : "Your password"}
                        className={cn("pl-9 pr-10 h-10 text-sm", passwordErr && passwordErr !== " " && "border-red-500/50 focus-visible:ring-red-500/30")}
                        value={password} onChange={(e) => setPassword(e.target.value)}
                        autoComplete={mode === "signin" ? "current-password" : "new-password"} disabled={isLoading}
                      />
                      <button type="button" onClick={() => setShowPassword(!showPassword)} tabIndex={-1}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                        {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                    <FieldError msg={passwordErr !== " " ? passwordErr : undefined} />
                    {mode === "signup" && <StrengthBar password={password} />}
                  </div>
                )}

                {/* Confirm password */}
                {mode === "signup" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="confirm" className="text-xs">Confirm password</Label>
                    <div className="relative">
                      <ShieldCheck size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="confirm" type={showConfirm ? "text" : "password"} placeholder="Repeat your password"
                        className={cn("pl-9 pr-10 h-10 text-sm", confirmErr && "border-red-500/50 focus-visible:ring-red-500/30")}
                        value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
                        autoComplete="new-password" disabled={isLoading}
                      />
                      <button type="button" onClick={() => setShowConfirm(!showConfirm)} tabIndex={-1}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                        {showConfirm ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                    <FieldError msg={confirmErr} />
                  </div>
                )}

                <Button type="submit" className="w-full h-10 gap-2" disabled={isLoading || !!oauthLoading}>
                  {isLoading ? <Loader2 size={14} className="animate-spin" /> : (
                    <>
                      {mode === "signin" && <>Sign in <ArrowRight size={14} /></>}
                      {mode === "signup" && <>Create account <ArrowRight size={14} /></>}
                      {mode === "forgot" && <>Send reset link <Mail size={14} /></>}
                    </>
                  )}
                </Button>
              </form>

              {mode === "signin" && (
                <Button variant="ghost" className="w-full h-9 text-sm text-muted-foreground hover:text-foreground gap-2" onClick={() => router.push("/dashboard")} disabled={isLoading}>
                  <Zap size={13} className="text-primary" /> Try without signing in
                </Button>
              )}

              {(mode === "signin" || mode === "signup") && (
                <p className="text-center text-xs text-muted-foreground">
                  {mode === "signin" ? (
                    <>Don't have an account?{" "}<button onClick={() => switchMode("signup")} className="text-primary hover:underline font-medium">Sign up free</button></>
                  ) : (
                    <>Already have an account?{" "}<button onClick={() => switchMode("signin")} className="text-primary hover:underline font-medium">Sign in</button></>
                  )}
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
