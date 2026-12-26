import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircleFill,
  Clock,
  CodeSlash,
  Cpu,
  Database,
  Envelope,
  ExclamationCircle,
  Eye,
  EyeSlash,
  Github,
  Google,
  Phone,
  Server,
} from "react-bootstrap-icons";
import { Loader2 } from "lucide-react";
import { useDashboardStore } from "@/lib/store";
import { supabase } from "@/lib/supabase";
import { usePreferences } from "@/lib/preferences";
import { useTheme } from "@/lib/theme";
import {
  clearSignupWizardState,
  evaluatePasswordStrength,
  getAuthRedirectUrl,
  getTimeOfDayGreeting,
  loadSignupWizardState,
  mapAuthError,
  persistInitialOnboardingGoal,
  saveSignupWizardState,
  SignupWizardState,
  validateEmailAddress,
  validateFullName,
} from "@/lib/auth-helpers";
import { cn } from "@/lib/utils";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { AuthBrandPanel } from "./AuthBrandPanel";

type AuthMode =
  | "signin"
  | "signup"
  | "signup-verify"
  | "forgot"
  | "forgot-otp"
  | "reset-password"
  | "expired-link"
  | "magic-sent";

const TRACK_OPTIONS: Array<{
  id: SignupWizardState["focusDomain"];
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "Frontend", label: "Frontend", Icon: CodeSlash },
  { id: "Backend", label: "Backend", Icon: Server },
  { id: "Data", label: "Data", Icon: Database },
  { id: "AI", label: "AI / ML", Icon: Cpu },
  { id: "Mobile", label: "Mobile", Icon: Phone },
];

const LEVEL_OPTIONS: Array<SignupWizardState["proficiency"]> = [
  "Beginner",
  "Intermediate",
  "Advanced",
];

const HOURS_OPTIONS = [3, 5, 8, 12];

interface FieldInputProps {
  id: string;
  label: string;
  placeholder?: string;
  type?: string;
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onKeyUp?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  autoComplete?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  maxLength?: number;
  rightElement?: React.ReactNode;
  error?: string | null;
  inputRef?: React.RefObject<HTMLInputElement>;
}

function FieldInput({
  id,
  label,
  placeholder,
  type = "text",
  value,
  onChange,
  onBlur,
  onKeyDown,
  onKeyUp,
  autoComplete,
  inputMode,
  maxLength,
  rightElement,
  error,
  inputRef,
}: FieldInputProps) {
  const errId = `${id}-error`;

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block text-xs font-semibold text-text"
      >
        {label}
      </label>

      <div
        className={cn(
          "relative flex min-h-[44px] items-center rounded-[10px] border bg-surface px-3 transition-colors",
          error
            ? "border-danger ring-1 ring-danger/25"
            : "border-border focus-within:border-[var(--auth-primary)] focus-within:ring-2 focus-within:ring-[var(--auth-primary)]/25 hover:border-text-muted/60",
        )}
      >
        <input
          ref={inputRef}
          id={id}
          type={type}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          onKeyDown={onKeyDown}
          onKeyUp={onKeyUp}
          autoComplete={autoComplete}
          inputMode={inputMode}
          maxLength={maxLength}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errId : undefined}
          className="w-full min-h-[42px] bg-transparent text-sm text-text placeholder:text-text-muted/60 focus:outline-none"
        />

        {rightElement && <div className="ml-2 shrink-0">{rightElement}</div>}
      </div>

      {error && (
        <p id={errId} className="flex items-center gap-1.5 text-xs font-medium text-danger">
          <ExclamationCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

function PasswordStrengthMeter({ password }: { password: string }) {
  const res = evaluatePasswordStrength(password);
  const segColors = ["bg-border", "bg-danger", "bg-warning", "bg-primary", "bg-success"];

  return (
    <div className="space-y-2 rounded-[10px] border border-border bg-surface-2/50 p-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-text-muted">Password strength</span>
        <span
          className={cn(
            "font-semibold",
            res.score >= 4
              ? "text-success"
              : res.score === 3
                ? "text-primary"
                : res.score === 2
                  ? "text-warning"
                  : "text-danger",
          )}
        >
          {res.label}
        </span>
      </div>
      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((step) => (
          <span
            key={step}
            className={cn(
              "h-1.5 rounded-sm transition-colors",
              res.score >= step ? segColors[res.score] : "bg-border",
            )}
          />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px]">
        {[
          { ok: res.checks.minLength, label: "8+ characters" },
          { ok: res.checks.hasCaseMix, label: "Upper & lowercase" },
          { ok: res.checks.hasNumberOrSymbol, label: "Number or symbol" },
          { ok: res.checks.notCommon, label: "Not common word" },
        ].map((rule) => (
          <span
            key={rule.label}
            className={cn(
              "inline-flex items-center gap-1",
              rule.ok ? "text-success font-semibold" : "text-text-muted",
            )}
          >
            <CheckCircleFill className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{rule.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

export function AuthWeb({ onSuccess }: { onSuccess: () => void }) {
  const store = useDashboardStore();
  const { theme } = useTheme();
  const { prefersReducedMotion, haptic } = usePreferences();

  const [mode, setMode] = useState<AuthMode>("signin");
  const [wizard, setWizard] = useState<SignupWizardState>(() => loadSignupWizardState());
  const [wizardDir, setWizardDir] = useState(1);
  const [greeting] = useState(() => getTimeOfDayGreeting());

  // Form states
  const [email, setEmail] = useState(() => wizard.email || "");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);

  // Validation & Status (never shown on initial load)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | null>>({});
  const [bannerError, setBannerError] = useState<{
    kind?: string;
    message: string;
  } | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [justSucceeded, setJustSucceeded] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [tempRecoveryToken, setTempRecoveryToken] = useState<string | null>(null);
  const [infoDialog, setInfoDialog] = useState<"terms" | "privacy" | "help" | null>(null);

  const nameInputRef = useRef<HTMLInputElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);
  const newPasswordInputRef = useRef<HTMLInputElement>(null);

  const enableGoogleOAuth =
    typeof import.meta !== "undefined" &&
    (import.meta as any).env?.VITE_ENABLE_GOOGLE_OAUTH === "true";
  const enableGithubOAuth =
    typeof import.meta !== "undefined" &&
    (import.meta as any).env?.VITE_ENABLE_GITHUB_OAUTH === "true";
  const hasSocialOAuth = enableGoogleOAuth || enableGithubOAuth;

  // Dynamic <title> per auth screen
  useEffect(() => {
    if (typeof document === "undefined") return;
    const titles: Record<AuthMode, string> = {
      signin: "Sign in — EduSync",
      signup: "Create account — EduSync",
      "signup-verify": "Verify your email — EduSync",
      forgot: "Forgot password — EduSync",
      "forgot-otp": "Enter reset code — EduSync",
      "reset-password": "Set new password — EduSync",
      "expired-link": "Link expired — EduSync",
      "magic-sent": "Check your email — EduSync",
    };
    document.title = titles[mode] || "EduSync — Sign in";
  }, [mode]);

  // Detect expired/invalid link or password recovery link params from Supabase redirect
  useEffect(() => {
    if (typeof window === "undefined") return;
    const combined = `${window.location.search} ${window.location.hash}`.toLowerCase();
    if (
      combined.includes("error_code=otp_expired") ||
      combined.includes("access_denied") ||
      combined.includes("invalid_token")
    ) {
      setMode("expired-link");
    } else if (combined.includes("type=recovery")) {
      store.setRecoveringPassword(true);
      setMode("reset-password");
    }
  }, []);

  // Resend cooldown countdown
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = window.setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(id);
  }, [resendCooldown]);

  const updateWizard = (patch: Partial<SignupWizardState>) => {
    setWizard((prev) => {
      const next = { ...prev, ...patch };
      saveSignupWizardState(next);
      return next;
    });
  };

  const triggerErrorFeedback = (msg: string, kind?: string) => {
    setBannerError({ kind, message: msg });
    setShakeKey((k) => k + 1);
    haptic("error");
  };

  const handleCapsLockCheck = (e: React.KeyboardEvent<HTMLInputElement>) => {
    try {
      setCapsLockOn(e.getModifierState("CapsLock"));
    } catch {}
  };

  const completeAuthenticatedEntry = (userObj: any, token: string) => {
    setJustSucceeded(true);
    haptic("success");
    window.setTimeout(() => {
      store.setAuth(userObj, token);
      onSuccess();
    }, 320);
  };

  const handleOAuthLogin = async (provider: "google" | "github") => {
    setBannerError(null);
    setIsSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: getAuthRedirectUrl("/") },
      });
      if (error) {
        triggerErrorFeedback(mapAuthError(error, "signin").message);
      }
    } catch (err) {
      triggerErrorFeedback(mapAuthError(err, "signin").message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const emailErr = validateEmailAddress(email);
    const pwdErr = !password ? "Please enter your password." : null;
    if (emailErr || pwdErr) {
      setFieldErrors({ email: emailErr, password: pwdErr });
      if (emailErr) emailInputRef.current?.focus();
      else passwordInputRef.current?.focus();
      setShakeKey((k) => k + 1);
      return;
    }

    setFieldErrors({});
    setBannerError(null);
    setSuccessNotice(null);
    setIsSubmitting(true);

    try {
      const { data, error: apiError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (apiError) {
        const mapped = mapAuthError(apiError, "signin");
        triggerErrorFeedback(mapped.message, mapped.kind);
        setIsSubmitting(false);
        return;
      }

      if (data.session && data.user) {
        if (typeof window !== "undefined" && window.localStorage) {
          window.localStorage.setItem("edusync_remember_me", String(rememberMe));
        }
        completeAuthenticatedEntry(
          {
            id: data.user.id,
            email: data.user.email,
            name: data.user.user_metadata?.full_name || "User",
          },
          data.session.access_token,
        );
      }
    } catch (err) {
      triggerErrorFeedback(mapAuthError(err, "signin").message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMagicLink = async () => {
    const emailErr = validateEmailAddress(email);
    if (emailErr) {
      setFieldErrors({ email: emailErr });
      emailInputRef.current?.focus();
      return;
    }
    setBannerError(null);
    setIsSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: getAuthRedirectUrl("/") },
      });
      if (error) {
        triggerErrorFeedback(mapAuthError(error, "magic").message);
      } else {
        setResendCooldown(30);
        setMode("magic-sent");
        setSuccessNotice("If an account exists, we have sent a sign-in link to your email.");
      }
    } catch (err) {
      triggerErrorFeedback(mapAuthError(err, "magic").message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (resendCooldown > 0) return;
    setIsSubmitting(true);
    setBannerError(null);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: (wizard.email || email).trim(),
      });
      if (error) {
        triggerErrorFeedback(mapAuthError(error, "signup").message);
      } else {
        setResendCooldown(30);
        setSuccessNotice("Verification email sent. Please check your inbox.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignupNextStep = () => {
    if (wizard.step === 1) {
      const nameErr = validateFullName(wizard.name);
      const emailErr = validateEmailAddress(wizard.email || email);
      const strength = evaluatePasswordStrength(password);
      const pwdErr =
        password.length < 6
          ? "Password must be at least 6 characters."
          : strength.score <= 1 && !strength.checks.notCommon
            ? "Please choose a less common password."
            : null;
      if (nameErr || emailErr || pwdErr) {
        setFieldErrors({ name: nameErr, email: emailErr, password: pwdErr });
        if (nameErr) nameInputRef.current?.focus();
        else if (emailErr) emailInputRef.current?.focus();
        else passwordInputRef.current?.focus();
        setShakeKey((k) => k + 1);
        return;
      }
      setFieldErrors({});
      setBannerError(null);
      setWizardDir(1);
      updateWizard({ step: 2, email: (wizard.email || email).trim() });
    } else if (wizard.step === 2) {
      setWizardDir(1);
      updateWizard({ step: 3 });
    }
  };

  const handleSignupFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!wizard.acceptedTerms) {
      setFieldErrors({ terms: "Please accept the Terms and Privacy Policy to continue." });
      return;
    }

    setFieldErrors({});
    setBannerError(null);
    setIsSubmitting(true);
    const targetEmail = (wizard.email || email).trim();

    try {
      const mappedDomain = wizard.focusDomain === "Data" ? "AI" : wizard.focusDomain;
      const { data, error: apiError } = await supabase.auth.signUp({
        email: targetEmail,
        password,
        options: {
          emailRedirectTo: getAuthRedirectUrl("/"),
          data: {
            full_name: wizard.name.trim(),
            focus_domain: mappedDomain,
            proficiency: wizard.proficiency,
            learning_hours: wizard.learningHours,
            weekly_digest: wizard.weeklyDigest,
          },
        },
      });

      if (apiError) {
        triggerErrorFeedback(mapAuthError(apiError, "signup").message);
        setIsSubmitting(false);
        return;
      }

      persistInitialOnboardingGoal(targetEmail, wizard);
      clearSignupWizardState();

      if (data.session && data.user) {
        completeAuthenticatedEntry(
          {
            id: data.user.id,
            email: data.user.email,
            name: data.user.user_metadata?.full_name || wizard.name.trim(),
          },
          data.session.access_token,
        );
      } else {
        setEmail(targetEmail);
        setResendCooldown(30);
        setMode("signup-verify");
        setSuccessNotice("Account created. Check your email for the 6-digit verification code.");
      }
    } catch (err) {
      triggerErrorFeedback(mapAuthError(err, "signup").message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifySignupOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp || otp.trim().length < 6) {
      setFieldErrors({ otp: "Please enter the 6-digit verification code." });
      return;
    }
    setIsSubmitting(true);
    setBannerError(null);
    try {
      const { data, error: apiError } = await supabase.auth.verifyOtp({
        email: (wizard.email || email).trim(),
        token: otp.trim(),
        type: "signup",
      });
      if (apiError) {
        const mapped = mapAuthError(apiError, "signup");
        triggerErrorFeedback(mapped.message, mapped.kind);
      } else if (data.session && data.user) {
        completeAuthenticatedEntry(
          {
            id: data.user.id,
            email: data.user.email,
            name: data.user.user_metadata?.full_name || wizard.name || "User",
          },
          data.session.access_token,
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailErr = validateEmailAddress(email);
    if (emailErr) {
      setFieldErrors({ email: emailErr });
      emailInputRef.current?.focus();
      return;
    }
    setFieldErrors({});
    setBannerError(null);
    setIsSubmitting(true);
    try {
      const { error: apiError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: getAuthRedirectUrl("/"),
      });
      if (apiError) {
        const mapped = mapAuthError(apiError, "reset");
        if (mapped.kind === "rate_limit" || mapped.kind === "network") {
          triggerErrorFeedback(mapped.message, mapped.kind);
          return;
        }
      }
      setResendCooldown(30);
      setMode("forgot-otp");
      setSuccessNotice(
        "If an account exists for that email, we have sent a recovery link and 6-digit code.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyResetOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp || otp.trim().length < 6) {
      setFieldErrors({ otp: "Please enter the 6-digit recovery code." });
      return;
    }
    setIsSubmitting(true);
    setBannerError(null);
    store.setRecoveringPassword(true);
    try {
      const { data, error: apiError } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: otp.trim(),
        type: "recovery",
      });
      if (apiError) {
        store.setRecoveringPassword(false);
        const mapped = mapAuthError(apiError, "reset");
        if (mapped.kind === "expired_link") {
          setMode("expired-link");
        } else {
          triggerErrorFeedback(mapped.message, mapped.kind);
        }
      } else {
        setTempRecoveryToken(data.session?.access_token || null);
        setMode("reset-password");
        setSuccessNotice("Code verified. Choose a new password below.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setFieldErrors({ newPassword: "Password must be at least 6 characters long." });
      newPasswordInputRef.current?.focus();
      return;
    }
    setIsSubmitting(true);
    setBannerError(null);
    try {
      const { data, error: apiError } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (apiError) {
        const mapped = mapAuthError(apiError, "reset");
        if (mapped.kind === "expired_link") setMode("expired-link");
        else triggerErrorFeedback(mapped.message, mapped.kind);
      } else {
        store.setRecoveringPassword(false);
        setJustSucceeded(true);
        setSuccessNotice("Password updated. Redirecting you now.");
        window.setTimeout(async () => {
          if (data.user) {
            let token = tempRecoveryToken;
            if (!token) {
              const { data: sessionData } = await supabase.auth.getSession();
              token = sessionData.session?.access_token || "";
            }
            if (token) {
              store.setAuth(
                {
                  id: data.user.id,
                  email: data.user.email,
                  name: data.user.user_metadata?.full_name || "User",
                },
                token,
              );
              onSuccess();
              return;
            }
          }
          setJustSucceeded(false);
          setMode("signin");
        }, 700);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const isContrast = theme === "contrast";
  const isMidnight = theme === "midnight";
  const skipMotion = prefersReducedMotion || isContrast;

  const primaryButtonClasses =
    "w-full h-11 rounded-[10px] font-semibold text-sm gap-2 shadow-none transition-transform active:scale-[0.98] [background-color:var(--auth-primary)] [color:var(--auth-primary-foreground)] hover:opacity-92";

  return (
    <div className="relative flex min-h-[100dvh] w-full max-w-full flex-col overflow-x-clip bg-background text-text">
      {/* Compact Top-Right Theme Switcher */}
      <div className="fixed right-4 top-4 z-40">
        <ThemeSwitcher />
      </div>

      <div className="mx-auto flex w-full max-w-[1260px] flex-1 flex-col justify-center px-3 py-4 sm:px-6 lg:px-10">
        <div className="grid w-full grid-cols-1 gap-4 lg:grid-cols-[1.22fr_1fr] lg:items-stretch lg:gap-8">
          {/* LEFT 55% (Desktop) / Slim Header Strip (Mobile/Tablet) */}
          <div className="flex flex-col">
            <AuthBrandPanel />
          </div>

          {/* RIGHT 45%: Form Column (max-w-440px centered) */}
          <div className="flex flex-col items-center justify-center">
            <div className="w-full max-w-[440px] space-y-2.5">
              {/* Calm static time-of-day greeting above form card */}
              <p className="px-1 text-xs font-medium text-text-muted">
                {greeting}
              </p>

              <motion.div
                key={shakeKey}
                initial={skipMotion ? false : { opacity: 0.01, y: 10 }}
                animate={
                  shakeKey > 0 && !skipMotion
                    ? { opacity: 1, y: 0, x: [0, -6, 6, -3, 3, 0] }
                    : { opacity: 1, y: 0 }
                }
                transition={
                  shakeKey > 0
                    ? { duration: 0.3 }
                    : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
                }
                style={
                  isContrast || isMidnight
                    ? undefined
                    : { boxShadow: "3px 3px 0 var(--border)" }
                }
                className={cn(
                  "w-full rounded-[16px] border bg-surface p-5 sm:p-7",
                  isContrast ? "border-2 border-border" : "border-border",
                )}
              >
                {/* Live region announcing form errors */}
                <div className="sr-only" aria-live="polite">
                  {bannerError?.message || successNotice || ""}
                </div>

                {/* Error & Success Banners */}
                {bannerError && (
                  <div
                    role="alert"
                    className="mb-4 rounded-[10px] border border-danger/35 bg-danger/10 p-3 text-xs text-danger space-y-2"
                  >
                    <div className="flex items-start gap-2">
                      <ExclamationCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span className="font-medium leading-snug">{bannerError.message}</span>
                    </div>
                    {bannerError.kind === "unconfirmed_email" && (
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={resendCooldown > 0 || isSubmitting}
                        onClick={() => void handleResendVerification()}
                        className="rounded-[10px] border-danger/30 bg-surface text-text shadow-none"
                      >
                        {resendCooldown > 0
                          ? `Resend in ${resendCooldown}s`
                          : "Resend verification email"}
                      </Button>
                    )}
                  </div>
                )}

                {successNotice && (
                  <div
                    role="status"
                    className="mb-4 flex items-start gap-2 rounded-[10px] border border-success/35 bg-success/10 p-3 text-xs text-success font-medium"
                  >
                    <CheckCircleFill className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{successNotice}</span>
                  </div>
                )}

                {/* ============================================================ */}
                {/* MODE: SIGN IN                                                */}
                {/* ============================================================ */}
                {mode === "signin" && (
                  <form onSubmit={handleSignInSubmit} noValidate className="space-y-4">
                    <div className="space-y-1">
                      <h2 className="font-serif text-2xl font-semibold tracking-tight text-text">
                        Welcome back
                      </h2>
                      <p className="text-sm text-text-muted">Your streak is waiting.</p>
                    </div>

                    {hasSocialOAuth && (
                      <>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {enableGoogleOAuth && (
                            <Button
                              type="button"
                              variant="outline"
                              disabled={isSubmitting}
                              onClick={() => void handleOAuthLogin("google")}
                              className="h-11 rounded-[10px] shadow-none gap-2 text-xs font-semibold active:scale-[0.98]"
                            >
                              <Google className="h-4 w-4" aria-hidden="true" />
                              <span>Continue with Google</span>
                            </Button>
                          )}
                          {enableGithubOAuth && (
                            <Button
                              type="button"
                              variant="outline"
                              disabled={isSubmitting}
                              onClick={() => void handleOAuthLogin("github")}
                              className="h-11 rounded-[10px] shadow-none gap-2 text-xs font-semibold active:scale-[0.98]"
                            >
                              <Github className="h-4 w-4" aria-hidden="true" />
                              <span>Continue with GitHub</span>
                            </Button>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-[11px] font-medium text-text-muted">
                          <span className="h-px flex-1 bg-border" />
                          <span>or continue with email</span>
                          <span className="h-px flex-1 bg-border" />
                        </div>
                      </>
                    )}

                    <div className="space-y-3.5">
                      <FieldInput
                        id="auth-signin-email"
                        inputRef={emailInputRef}
                        label="Email address"
                        placeholder="you@university.edu"
                        type="email"
                        inputMode="email"
                        autoComplete="username"
                        value={email}
                        onChange={setEmail}
                        onBlur={() =>
                          setFieldErrors((f) => ({ ...f, email: validateEmailAddress(email) }))
                        }
                        error={fieldErrors.email}
                      />

                      <FieldInput
                        id="auth-signin-password"
                        inputRef={passwordInputRef}
                        label="Password"
                        placeholder="Enter your password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        value={password}
                        onChange={setPassword}
                        onBlur={() =>
                          setFieldErrors((f) => ({
                            ...f,
                            password: !password ? "Please enter your password." : null,
                          }))
                        }
                        onKeyDown={handleCapsLockCheck}
                        onKeyUp={handleCapsLockCheck}
                        error={fieldErrors.password}
                        rightElement={
                          <button
                            type="button"
                            onClick={() => setShowPassword((s) => !s)}
                            aria-label={showPassword ? "Hide password" : "Show password"}
                            className="flex h-9 w-9 items-center justify-center rounded-[8px] text-text-muted hover:bg-surface-2 hover:text-text cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--auth-primary)]"
                          >
                            {showPassword ? (
                              <EyeSlash className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        }
                      />

                      {capsLockOn && (
                        <p className="text-[11px] font-medium text-warning">
                          Caps Lock is currently on.
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <label className="inline-flex min-h-[36px] items-center gap-2 text-text-muted cursor-pointer">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          className="h-4 w-4 rounded border-border accent-[var(--auth-primary)]"
                        />
                        <span>Remember me</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setBannerError(null);
                          setSuccessNotice(null);
                          setFieldErrors({});
                          setMode("forgot");
                        }}
                        className="min-h-[36px] font-semibold text-[var(--auth-primary)] hover:underline cursor-pointer rounded px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--auth-primary)]"
                      >
                        Forgot password?
                      </button>
                    </div>

                    <Button
                      type="submit"
                      disabled={isSubmitting || justSucceeded}
                      className={primaryButtonClasses}
                    >
                      {justSucceeded ? (
                        <>
                          <CheckCircleFill className="h-4 w-4" />
                          <span>Signed in</span>
                        </>
                      ) : isSubmitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Signing in...</span>
                        </>
                      ) : (
                        <>
                          <span>Sign in</span>
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </>
                      )}
                    </Button>

                    <div className="text-center">
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => void handleMagicLink()}
                        className="inline-flex min-h-[36px] items-center justify-center text-xs font-medium text-text-muted hover:text-[var(--auth-primary)] hover:underline cursor-pointer rounded px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--auth-primary)]"
                      >
                        Sign in with a magic link instead
                      </button>
                    </div>

                    <div className="border-t border-border pt-3 text-center text-xs text-text-muted">
                      New to EduSync?{" "}
                      <button
                        type="button"
                        onClick={() => {
                          setBannerError(null);
                          setSuccessNotice(null);
                          setFieldErrors({});
                          setMode("signup");
                        }}
                        className="font-semibold text-[var(--auth-primary)] hover:underline cursor-pointer rounded px-1 py-1"
                      >
                        Create account
                      </button>
                    </div>
                  </form>
                )}

                {/* ============================================================ */}
                {/* MODE: 3-STEP SIGN UP FLOW                                    */}
                {/* ============================================================ */}
                {mode === "signup" && (
                  <form onSubmit={handleSignupFinish} noValidate className="space-y-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                          Step {wizard.step} of 3
                        </span>
                        <div className="flex items-center gap-1.5" aria-hidden="true">
                          {[1, 2, 3].map((s) => (
                            <span
                              key={s}
                              className={cn(
                                "h-1.5 rounded-sm transition-all",
                                wizard.step === s
                                  ? "w-6 bg-[var(--auth-primary)]"
                                  : wizard.step > s
                                    ? "w-2.5 bg-success"
                                    : "w-2.5 bg-border",
                              )}
                            />
                          ))}
                        </div>
                      </div>
                      <h2 className="font-serif text-2xl font-semibold tracking-tight text-text">
                        {wizard.step === 1
                          ? "Start your pathway."
                          : wizard.step === 2
                            ? "Choose your focus."
                            : "Review and finish."}
                      </h2>
                      <p className="text-xs text-text-muted">
                        {wizard.step === 1
                          ? "Create your login details."
                          : wizard.step === 2
                            ? "Pick a target role and weekly pace."
                            : "Confirm your preferences to begin."}
                      </p>
                    </div>

                    <AnimatePresence mode="wait" custom={wizardDir}>
                      <motion.div
                        key={wizard.step}
                        initial={
                          skipMotion
                            ? { opacity: 0.01 }
                            : { opacity: 0.01, x: wizardDir * 16 }
                        }
                        animate={{ opacity: 1, x: 0 }}
                        exit={
                          skipMotion
                            ? { opacity: 0 }
                            : { opacity: 0, x: -wizardDir * 16 }
                        }
                        transition={{ duration: 0.16 }}
                        className="space-y-3.5"
                      >
                        {wizard.step === 1 && (
                          <>
                            <FieldInput
                              id="auth-signup-name"
                              inputRef={nameInputRef}
                              label="Full name"
                              placeholder="Tejaswi Reddy"
                              autoComplete="name"
                              value={wizard.name}
                              onChange={(v) => updateWizard({ name: v })}
                              onBlur={() =>
                                setFieldErrors((f) => ({
                                  ...f,
                                  name: validateFullName(wizard.name),
                                }))
                              }
                              error={fieldErrors.name}
                            />

                            <FieldInput
                              id="auth-signup-email"
                              inputRef={emailInputRef}
                              label="Email address"
                              placeholder="you@university.edu"
                              type="email"
                              inputMode="email"
                              autoComplete="email"
                              value={wizard.email || email}
                              onChange={(v) => {
                                setEmail(v);
                                updateWizard({ email: v });
                              }}
                              onBlur={() =>
                                setFieldErrors((f) => ({
                                  ...f,
                                  email: validateEmailAddress(wizard.email || email),
                                }))
                              }
                              error={fieldErrors.email}
                            />

                            <FieldInput
                              id="auth-signup-password"
                              inputRef={passwordInputRef}
                              label="Password"
                              placeholder="At least 8 characters"
                              type={showPassword ? "text" : "password"}
                              autoComplete="new-password"
                              value={password}
                              onChange={setPassword}
                              error={fieldErrors.password}
                              rightElement={
                                <button
                                  type="button"
                                  onClick={() => setShowPassword((s) => !s)}
                                  aria-label={showPassword ? "Hide password" : "Show password"}
                                  className="flex h-9 w-9 items-center justify-center rounded-[8px] text-text-muted hover:bg-surface-2 hover:text-text cursor-pointer"
                                >
                                  {showPassword ? (
                                    <EyeSlash className="h-4 w-4" />
                                  ) : (
                                    <Eye className="h-4 w-4" />
                                  )}
                                </button>
                              }
                            />

                            <PasswordStrengthMeter password={password} />
                          </>
                        )}

                        {wizard.step === 2 && (
                          <>
                            <div className="space-y-1.5">
                              <span className="text-xs font-semibold text-text">Target Track</span>
                              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                                {TRACK_OPTIONS.map((tr) => {
                                  const Icon = tr.Icon;
                                  const active = wizard.focusDomain === tr.id;
                                  return (
                                    <button
                                      key={tr.id}
                                      type="button"
                                      onClick={() => updateWizard({ focusDomain: tr.id })}
                                      className={cn(
                                        "flex min-h-[44px] items-center gap-2 rounded-[10px] border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer",
                                        active
                                          ? "border-[var(--auth-primary)] bg-[var(--auth-primary)]/10 text-[var(--auth-primary)]"
                                          : "border-border bg-surface text-text hover:border-text-muted/60",
                                      )}
                                    >
                                      <Icon className="h-3.5 w-3.5 shrink-0" />
                                      <span className="truncate">{tr.label}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <span className="text-xs font-semibold text-text">Experience Level</span>
                              <div className="grid grid-cols-3 gap-2">
                                {LEVEL_OPTIONS.map((lvl) => (
                                  <button
                                    key={lvl}
                                    type="button"
                                    onClick={() => updateWizard({ proficiency: lvl })}
                                    className={cn(
                                      "min-h-[40px] rounded-[10px] border px-2 py-2 text-xs font-semibold transition-colors cursor-pointer",
                                      wizard.proficiency === lvl
                                        ? "border-[var(--auth-primary)] bg-[var(--auth-primary)]/10 text-[var(--auth-primary)]"
                                        : "border-border bg-surface text-text hover:border-text-muted/60",
                                    )}
                                  >
                                    {lvl}
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <span className="text-xs font-semibold text-text">Weekly Study Goal</span>
                              <div className="grid grid-cols-4 gap-2">
                                {HOURS_OPTIONS.map((hrs) => (
                                  <button
                                    key={hrs}
                                    type="button"
                                    onClick={() => updateWizard({ learningHours: hrs })}
                                    className={cn(
                                      "min-h-[40px] rounded-[10px] border px-2 py-2 text-xs font-semibold transition-colors cursor-pointer",
                                      wizard.learningHours === hrs
                                        ? "border-[var(--auth-primary)] bg-[var(--auth-primary)]/10 text-[var(--auth-primary)]"
                                        : "border-border bg-surface text-text hover:border-text-muted/60",
                                    )}
                                  >
                                    {hrs} hrs
                                  </button>
                                ))}
                              </div>
                            </div>
                          </>
                        )}

                        {wizard.step === 3 && (
                          <div className="space-y-3">
                            <div className="rounded-[10px] border border-border bg-surface-2/40 p-3.5 text-xs space-y-1">
                              <p className="font-semibold text-text">{wizard.name}</p>
                              <p className="text-text-muted">{wizard.email}</p>
                              <p className="text-[var(--auth-primary)] font-semibold pt-1">
                                {wizard.focusDomain} · {wizard.proficiency} · {wizard.learningHours} hrs/week
                              </p>
                            </div>

                            <label className="flex items-start gap-2.5 text-xs text-text cursor-pointer rounded-[10px] border border-border p-3">
                              <input
                                type="checkbox"
                                checked={wizard.acceptedTerms}
                                onChange={(e) => {
                                  updateWizard({ acceptedTerms: e.target.checked });
                                  setFieldErrors((f) => ({ ...f, terms: null }));
                                }}
                                className="mt-0.5 h-4 w-4 rounded accent-[var(--auth-primary)]"
                              />
                              <span>
                                I agree to the{" "}
                                <button
                                  type="button"
                                  onClick={() => setInfoDialog("terms")}
                                  className="font-semibold text-[var(--auth-primary)] hover:underline"
                                >
                                  Terms
                                </button>{" "}
                                and{" "}
                                <button
                                  type="button"
                                  onClick={() => setInfoDialog("privacy")}
                                  className="font-semibold text-[var(--auth-primary)] hover:underline"
                                >
                                  Privacy Policy
                                </button>
                                .
                              </span>
                            </label>
                            {fieldErrors.terms && (
                              <p className="text-xs font-medium text-danger">{fieldErrors.terms}</p>
                            )}

                            <label className="flex items-center justify-between rounded-[10px] border border-border p-3 text-xs text-text cursor-pointer">
                              <span>Email me weekly progress summaries</span>
                              <Switch
                                checked={wizard.weeklyDigest}
                                onCheckedChange={(v) => updateWizard({ weeklyDigest: v })}
                              />
                            </label>
                          </div>
                        )}
                      </motion.div>
                    </AnimatePresence>

                    <div className="flex items-center gap-2.5 pt-1">
                      {wizard.step > 1 && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            setWizardDir(-1);
                            updateWizard({ step: (wizard.step - 1) as 1 | 2 });
                          }}
                          className="h-11 rounded-[10px] shadow-none gap-1.5 active:scale-[0.98]"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" />
                          <span>Back</span>
                        </Button>
                      )}

                      {wizard.step < 3 ? (
                        <Button
                          type="button"
                          onClick={handleSignupNextStep}
                          className={cn(primaryButtonClasses, "flex-1")}
                        >
                          <span>Continue</span>
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      ) : (
                        <Button
                          type="submit"
                          disabled={isSubmitting || justSucceeded}
                          className={cn(primaryButtonClasses, "flex-1")}
                        >
                          {justSucceeded ? (
                            <>
                              <CheckCircleFill className="h-4 w-4" />
                              <span>Account ready</span>
                            </>
                          ) : isSubmitting ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              <span>Creating...</span>
                            </>
                          ) : (
                            <span>Create account</span>
                          )}
                        </Button>
                      )}
                    </div>

                    <div className="border-t border-border pt-3 text-center text-xs text-text-muted">
                      Already have an account?{" "}
                      <button
                        type="button"
                        onClick={() => {
                          setBannerError(null);
                          setSuccessNotice(null);
                          setFieldErrors({});
                          setMode("signin");
                        }}
                        className="font-semibold text-[var(--auth-primary)] hover:underline cursor-pointer rounded px-1 py-1"
                      >
                        Sign in
                      </button>
                    </div>
                  </form>
                )}

                {/* ============================================================ */}
                {/* MODE: VERIFY SIGNUP OTP                                      */}
                {/* ============================================================ */}
                {mode === "signup-verify" && (
                  <form onSubmit={handleVerifySignupOtp} className="space-y-4">
                    <div className="space-y-1">
                      <h2 className="font-serif text-2xl font-semibold text-text">
                        Check your email
                      </h2>
                      <p className="text-xs text-text-muted">
                        Enter the 6-digit verification code sent to <strong>{wizard.email || email}</strong>.
                      </p>
                    </div>

                    <FieldInput
                      id="auth-signup-otp"
                      label="6-digit verification code"
                      placeholder="123456"
                      inputMode="numeric"
                      maxLength={6}
                      value={otp}
                      onChange={setOtp}
                      error={fieldErrors.otp}
                    />

                    <Button type="submit" disabled={isSubmitting} className={primaryButtonClasses}>
                      {isSubmitting ? "Verifying..." : "Verify email"}
                    </Button>

                    <div className="flex items-center justify-between text-xs pt-1">
                      <button
                        type="button"
                        disabled={resendCooldown > 0 || isSubmitting}
                        onClick={() => void handleResendVerification()}
                        className="font-semibold text-[var(--auth-primary)] hover:underline disabled:opacity-50 cursor-pointer"
                      >
                        {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend code"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setMode("signin")}
                        className="font-semibold text-text-muted hover:text-text cursor-pointer"
                      >
                        Back to Sign in
                      </button>
                    </div>
                  </form>
                )}

                {/* ============================================================ */}
                {/* MODE: FORGOT PASSWORD / OTP / RESET PASSWORD / EXPIRED       */}
                {/* ============================================================ */}
                {mode === "forgot" && (
                  <form onSubmit={handleForgotSubmit} noValidate className="space-y-4">
                    <div className="space-y-1">
                      <h2 className="font-serif text-2xl font-semibold text-text">
                        Forgot password?
                      </h2>
                      <p className="text-xs text-text-muted">
                        Enter your email address and we will send a reset link and verification code.
                      </p>
                    </div>

                    <FieldInput
                      id="auth-forgot-email"
                      inputRef={emailInputRef}
                      label="Email address"
                      placeholder="you@university.edu"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      value={email}
                      onChange={setEmail}
                      error={fieldErrors.email}
                    />

                    <Button type="submit" disabled={isSubmitting} className={primaryButtonClasses}>
                      {isSubmitting ? "Sending..." : "Send reset link"}
                    </Button>

                    <button
                      type="button"
                      onClick={() => setMode("signin")}
                      className="w-full text-center text-xs font-semibold text-text-muted hover:text-text cursor-pointer py-1"
                    >
                      Back to Sign in
                    </button>
                  </form>
                )}

                {mode === "forgot-otp" && (
                  <form onSubmit={handleVerifyResetOtp} className="space-y-4">
                    <div className="space-y-1">
                      <h2 className="font-serif text-2xl font-semibold text-text">
                        Enter reset code
                      </h2>
                      <p className="text-xs text-text-muted">
                        Click the emailed link or enter the 6-digit code sent to <strong>{email}</strong>.
                      </p>
                    </div>

                    <FieldInput
                      id="auth-reset-otp"
                      label="6-digit recovery code"
                      placeholder="123456"
                      inputMode="numeric"
                      maxLength={6}
                      value={otp}
                      onChange={setOtp}
                      error={fieldErrors.otp}
                    />

                    <Button type="submit" disabled={isSubmitting} className={primaryButtonClasses}>
                      {isSubmitting ? "Verifying..." : "Verify code"}
                    </Button>

                    <div className="flex items-center justify-between text-xs">
                      <button
                        type="button"
                        disabled={resendCooldown > 0 || isSubmitting}
                        onClick={async () => {
                          setResendCooldown(30);
                          await supabase.auth.resetPasswordForEmail(email.trim(), {
                            redirectTo: getAuthRedirectUrl("/"),
                          });
                          setSuccessNotice("If an account exists, a new link was sent.");
                        }}
                        className="font-semibold text-[var(--auth-primary)] hover:underline disabled:opacity-50 cursor-pointer"
                      >
                        {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend link"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setMode("signin")}
                        className="font-semibold text-text-muted hover:text-text cursor-pointer"
                      >
                        Back to Sign in
                      </button>
                    </div>
                  </form>
                )}

                {mode === "reset-password" && (
                  <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
                    <div className="space-y-1">
                      <h2 className="font-serif text-2xl font-semibold text-text">
                        Set new password
                      </h2>
                      <p className="text-xs text-text-muted">
                        Choose a strong password for your EduSync account.
                      </p>
                    </div>

                    <FieldInput
                      id="auth-new-password"
                      inputRef={newPasswordInputRef}
                      label="New password"
                      placeholder="Enter a new password"
                      type={showNewPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={setNewPassword}
                      error={fieldErrors.newPassword}
                      rightElement={
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((s) => !s)}
                          aria-label={showNewPassword ? "Hide password" : "Show password"}
                          className="flex h-9 w-9 items-center justify-center rounded-[8px] text-text-muted hover:bg-surface-2 hover:text-text cursor-pointer"
                        >
                          {showNewPassword ? (
                            <EyeSlash className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      }
                    />

                    <PasswordStrengthMeter password={newPassword} />

                    <Button
                      type="submit"
                      disabled={isSubmitting || justSucceeded}
                      className={primaryButtonClasses}
                    >
                      {justSucceeded
                        ? "Password updated"
                        : isSubmitting
                          ? "Updating..."
                          : "Update password"}
                    </Button>
                  </form>
                )}

                {(mode === "expired-link" || mode === "magic-sent") && (
                  <div className="space-y-4 text-center py-2">
                    <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-[10px] border border-border bg-surface-2 text-[var(--auth-primary)]">
                      {mode === "expired-link" ? (
                        <Clock className="h-5 w-5" />
                      ) : (
                        <Envelope className="h-5 w-5" />
                      )}
                    </div>
                    <div className="space-y-1">
                      <h2 className="font-serif text-xl font-semibold text-text">
                        {mode === "expired-link" ? "Link expired or invalid" : "Check your email"}
                      </h2>
                      <p className="text-xs text-text-muted">
                        {mode === "expired-link"
                          ? "For security, verification and reset links expire quickly. Request a fresh link below."
                          : "If an account exists for that email, we have sent a sign-in link."}
                      </p>
                    </div>
                    <Button
                      onClick={() => {
                        setBannerError(null);
                        setMode(mode === "expired-link" ? "forgot" : "signin");
                      }}
                      className={primaryButtonClasses}
                    >
                      {mode === "expired-link" ? "Request a new link" : "Back to Sign in"}
                    </Button>
                  </div>
                )}
              </motion.div>

              {/* Form Footer: Terms, Privacy & Help */}
              <footer className="flex flex-wrap items-center justify-between gap-3 px-1 pt-1 text-xs text-text-muted">
                <span>
                  Your data stays private under our{" "}
                  <button
                    type="button"
                    onClick={() => setInfoDialog("privacy")}
                    className="underline hover:text-text cursor-pointer"
                  >
                    Privacy Policy
                  </button>
                  .
                </span>
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setInfoDialog("terms")}
                    className="hover:text-text hover:underline cursor-pointer"
                  >
                    Terms
                  </button>
                  <button
                    type="button"
                    onClick={() => setInfoDialog("privacy")}
                    className="hover:text-text hover:underline cursor-pointer"
                  >
                    Privacy
                  </button>
                  <button
                    type="button"
                    onClick={() => setInfoDialog("help")}
                    className="hover:text-text hover:underline cursor-pointer"
                  >
                    Help
                  </button>
                </div>
              </footer>
            </div>
          </div>
        </div>
      </div>

      {/* Terms / Privacy / Help Info Dialog */}
      <Dialog open={infoDialog !== null} onOpenChange={(o) => !o && setInfoDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="capitalize">{infoDialog}</DialogTitle>
            <DialogDescription>EduSync Student Platform Information</DialogDescription>
          </DialogHeader>
          <p className="text-xs leading-relaxed text-text-muted">
            {infoDialog === "terms"
              ? "EduSync helps learners build verified skills, complete coursework, and prepare for career roles. Use your real email address to preserve verified credentials and portfolio links."
              : infoDialog === "privacy"
                ? "Your email, learning progress, and quiz submissions are authenticated via Supabase Auth and isolated under Row Level Security policies. Your data is never sold or shared with third-party advertisers."
                : "Having trouble signing in? Verify your email address, check Caps Lock, or select Forgot password / magic link to regain access."}
          </p>
        </DialogContent>
      </Dialog>
    </div>
  );
}
