/**
 * Authentication Validation, Password Strength, Non-Enumerating Error Mapping,
 * Signup Step State Persistence, and Dynamic Preview Redirect URL Helpers.
 */

export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  label: "Too weak" | "Weak" | "Fair" | "Good" | "Strong";
  checks: {
    minLength: boolean;
    hasCaseMix: boolean;
    hasNumberOrSymbol: boolean;
    notCommon: boolean;
  };
}

const COMMON_PASSWORDS = new Set([
  "password",
  "123456",
  "12345678",
  "123456789",
  "qwerty",
  "abc123",
  "letmein",
  "admin",
  "admin123",
  "welcome",
  "iloveyou",
  "edusync",
  "passw0rd",
]);

export function validateEmailAddress(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) return "Please enter your email address.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) {
    return "Please enter a valid email address (for example, name@domain.com).";
  }
  return null;
}

export function validateFullName(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return "Please enter your full name.";
  if (trimmed.length < 2) return "Name must be at least 2 characters.";
  return null;
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const minLength = password.length >= 8;
  const hasCaseMix = /[a-z]/.test(password) && /[A-Z]/.test(password);
  const hasNumberOrSymbol = /[0-9]/.test(password) || /[^A-Za-z0-9]/.test(password);
  const notCommon =
    password.length > 0 && !COMMON_PASSWORDS.has(password.trim().toLowerCase());

  if (!password) {
    return {
      score: 0,
      label: "Too weak",
      checks: { minLength, hasCaseMix, hasNumberOrSymbol, notCommon: false },
    };
  }

  let points = 0;
  if (minLength) points += 1;
  if (hasCaseMix) points += 1;
  if (hasNumberOrSymbol) points += 1;
  if (notCommon && password.length >= 10) points += 1;

  if (!notCommon) {
    return {
      score: 1,
      label: "Weak",
      checks: { minLength, hasCaseMix, hasNumberOrSymbol, notCommon },
    };
  }

  const score = Math.max(1, Math.min(4, points)) as 1 | 2 | 3 | 4;
  const label =
    score === 4 ? "Strong" : score === 3 ? "Good" : score === 2 ? "Fair" : "Weak";

  return {
    score,
    label,
    checks: { minLength, hasCaseMix, hasNumberOrSymbol, notCommon },
  };
}

export type MappedAuthErrorKind =
  | "invalid_credentials"
  | "unconfirmed_email"
  | "rate_limit"
  | "network"
  | "expired_link"
  | "generic";

export interface MappedAuthError {
  kind: MappedAuthErrorKind;
  message: string;
}

/**
 * Security-first error mapper: never reveals whether an email address exists on sign-in
 * or password reset requests.
 */
export function mapAuthError(err: unknown, context: "signin" | "signup" | "reset" | "magic"): MappedAuthError {
  const raw =
    typeof err === "string"
      ? err
      : (err as any)?.message || (err as any)?.error_description || JSON.stringify(err || "");
  const status = (err as any)?.status;
  const lower = String(raw).toLowerCase();

  if (
    lower.includes("otp_expired") ||
    lower.includes("token has expired") ||
    lower.includes("expired") ||
    lower.includes("invalid token")
  ) {
    return {
      kind: "expired_link",
      message: "This verification link or code has expired or is invalid. Request a new one below.",
    };
  }

  if (status === 429 || lower.includes("rate limit") || lower.includes("too many requests")) {
    return {
      kind: "rate_limit",
      message: "Too many attempts. Try again in a few minutes.",
    };
  }

  if (
    status === 504 ||
    lower.includes("504") ||
    lower.includes("timeout") ||
    lower.includes("failed to fetch") ||
    lower.includes("network")
  ) {
    return {
      kind: "network",
      message: "Connection timed out or network unavailable. Check your internet and try again.",
    };
  }

  if (lower.includes("email not confirmed")) {
    return {
      kind: "unconfirmed_email",
      message: "Please verify your email address before signing in.",
    };
  }

  if (context === "signin") {
    // Non-enumerating: cover invalid login credentials / user not found / bad password with same text
    if (
      lower.includes("invalid login") ||
      lower.includes("invalid_credentials") ||
      lower.includes("user not found") ||
      lower.includes("wrong password")
    ) {
      return {
        kind: "invalid_credentials",
        message: "Incorrect email or password. Try again or reset your password.",
      };
    }
  }

  if (context === "signup" && lower.includes("already registered")) {
    return {
      kind: "generic",
      message: "Unable to complete sign up with those details. Try signing in or resetting your password.",
    };
  }

  if (context === "magic" || context === "reset") {
    return {
      kind: "generic",
      message: "Could not process the request right now. Please try again shortly.",
    };
  }

  return {
    kind: "generic",
    message:
      raw && raw !== "{}"
        ? String(raw)
        : "Something went wrong. Please check your details and try again.",
  };
}

/**
 * Returns the current origin for Supabase OAuth & email redirect URLs so both
 * production domains and dynamic Vercel preview deployments work identically.
 */
export function getAuthRedirectUrl(path: string = "/"): string {
  if (typeof window === "undefined") return "https://edusync-black.vercel.app/";
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${window.location.origin}${normalizedPath}`;
}

export interface SignupWizardState {
  step: 1 | 2 | 3;
  name: string;
  email: string;
  focusDomain: "Frontend" | "Backend" | "Data" | "AI" | "Mobile";
  proficiency: "Beginner" | "Intermediate" | "Advanced";
  learningHours: number;
  acceptedTerms: boolean;
  weeklyDigest: boolean;
}

export const DEFAULT_SIGNUP_WIZARD_STATE: SignupWizardState = {
  step: 1,
  name: "",
  email: "",
  focusDomain: "Frontend",
  proficiency: "Beginner",
  learningHours: 5,
  acceptedTerms: false,
  weeklyDigest: true,
};

const SIGNUP_WIZARD_KEY = "edusync_signup_wizard_draft";

export function saveSignupWizardState(draft: SignupWizardState) {
  if (typeof window === "undefined" || !window.sessionStorage) return;
  try {
    window.sessionStorage.setItem(SIGNUP_WIZARD_KEY, JSON.stringify(draft));
  } catch {}
}

export function loadSignupWizardState(): SignupWizardState {
  if (typeof window === "undefined" || !window.sessionStorage) {
    return DEFAULT_SIGNUP_WIZARD_STATE;
  }
  try {
    const raw = window.sessionStorage.getItem(SIGNUP_WIZARD_KEY);
    if (!raw) return DEFAULT_SIGNUP_WIZARD_STATE;
    return { ...DEFAULT_SIGNUP_WIZARD_STATE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SIGNUP_WIZARD_STATE;
  }
}

export function clearSignupWizardState() {
  if (typeof window === "undefined" || !window.sessionStorage) return;
  try {
    window.sessionStorage.removeItem(SIGNUP_WIZARD_KEY);
  } catch {}
}

/**
 * Maps Auth Step 2 track selection ("Data" -> "AI") into EduSync recommendation domain
 * and saves initial survey preferences for the user's email.
 */
export function persistInitialOnboardingGoal(
  email: string,
  goal: Pick<SignupWizardState, "focusDomain" | "proficiency" | "learningHours">,
) {
  if (typeof window === "undefined" || !window.localStorage || !email) return;
  const mappedDomain = goal.focusDomain === "Data" ? "AI" : goal.focusDomain;
  try {
    window.localStorage.setItem(
      `survey_answers_${email}`,
      JSON.stringify({
        focusDomain: mappedDomain,
        proficiency: goal.proficiency,
        learningHours: goal.learningHours,
      }),
    );
    window.localStorage.setItem(`survey_completed_${email}`, "true");
    window.localStorage.setItem(`edusync_needs_onboarding_${email}`, "true");
  } catch {}
}

/**
 * Returns a calm, static greeting based on local hour of day.
 */
export function getTimeOfDayGreeting(hour: number = new Date().getHours()): string {
  if (hour >= 5 && hour < 12) {
    return "Good morning. Ready for 20 focused minutes?";
  }
  if (hour >= 12 && hour < 17) {
    return "Good afternoon. Pick up one skill and build momentum.";
  }
  if (hour >= 17 && hour < 22) {
    return "Good evening. Ready for 20 focused minutes?";
  }
  return "Quiet hours. One short lesson beats zero.";
}
