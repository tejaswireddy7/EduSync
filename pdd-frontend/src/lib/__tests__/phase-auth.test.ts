import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  clearSignupWizardState,
  DEFAULT_SIGNUP_WIZARD_STATE,
  evaluatePasswordStrength,
  getAuthRedirectUrl,
  getTimeOfDayGreeting,
  loadSignupWizardState,
  mapAuthError,
  persistInitialOnboardingGoal,
  saveSignupWizardState,
  validateEmailAddress,
  validateFullName,
} from "../auth-helpers.ts";

describe("Auth validation rules", () => {
  it("validates email addresses on blur", () => {
    assert.equal(validateEmailAddress(""), "Please enter your email address.");
    assert.equal(validateEmailAddress("   "), "Please enter your email address.");
    assert.match(validateEmailAddress("not-an-email") || "", /valid email/);
    assert.match(validateEmailAddress("student@domain") || "", /valid email/);
    assert.equal(validateEmailAddress("student@edusync.dev"), null);
  });

  it("validates full name length", () => {
    assert.equal(validateFullName(""), "Please enter your full name.");
    assert.equal(validateFullName("A"), "Name must be at least 2 characters.");
    assert.equal(validateFullName("Tejaswi Reddy"), null);
  });
});

describe("Password strength evaluator", () => {
  it("rejects empty and common passwords", () => {
    const empty = evaluatePasswordStrength("");
    assert.equal(empty.score, 0);
    assert.equal(empty.label, "Too weak");

    const common = evaluatePasswordStrength("password");
    assert.equal(common.score, 1);
    assert.equal(common.label, "Weak");
    assert.equal(common.checks.notCommon, false);
  });

  it("scores strong passwords with length, case mix, and symbols/numbers", () => {
    const strong = evaluatePasswordStrength("EduSync!2026Path");
    assert.equal(strong.score, 4);
    assert.equal(strong.label, "Strong");
    assert.deepEqual(strong.checks, {
      minLength: true,
      hasCaseMix: true,
      hasNumberOrSymbol: true,
      notCommon: true,
    });
  });

  it("distinguishes Fair and Good intermediate strengths", () => {
    const fair = evaluatePasswordStrength("edusync1");
    assert.equal(fair.score, 2);
    assert.equal(fair.label, "Fair");

    const good = evaluatePasswordStrength("Edusync1");
    assert.equal(good.score, 3);
    assert.equal(good.label, "Good");
  });
});

describe("Non-enumerating error mapping", () => {
  it("returns identical message for wrong password and unknown email", () => {
    const wrongCreds = mapAuthError(
      { message: "Invalid login credentials" },
      "signin",
    );
    const missingUser = mapAuthError(
      { message: "User not found" },
      "signin",
    );

    assert.equal(wrongCreds.kind, "invalid_credentials");
    assert.equal(missingUser.kind, "invalid_credentials");
    assert.equal(wrongCreds.message, missingUser.message);
  });

  it("maps unconfirmed email, rate limit, expired link, and network errors cleanly", () => {
    assert.equal(
      mapAuthError({ message: "Email not confirmed" }, "signin").kind,
      "unconfirmed_email",
    );
    assert.equal(
      mapAuthError({ status: 429, message: "Too many requests" }, "signin").kind,
      "rate_limit",
    );
    assert.equal(
      mapAuthError({ message: "otp_expired" }, "reset").kind,
      "expired_link",
    );
    assert.equal(
      mapAuthError({ message: "Failed to fetch" }, "signin").kind,
      "network",
    );
  });

  it("does not leak registration status on duplicate signup email", () => {
    const dup = mapAuthError({ message: "User already registered" }, "signup");
    assert.equal(dup.kind, "generic");
    assert.doesNotMatch(dup.message.toLowerCase(), /already registered|exists/);
  });
});

describe("Redirect URLs, post-login goals, and signup wizard persistence", () => {
  it("builds dynamic redirect URLs from window.location.origin (including Vercel preview URLs)", () => {
    const origWindow = (globalThis as any).window;
    try {
      (globalThis as any).window = {
        location: { origin: "https://edusync-preview-123.vercel.app" },
      };
      assert.equal(
        getAuthRedirectUrl("/auth/callback"),
        "https://edusync-preview-123.vercel.app/auth/callback",
      );
      assert.equal(
        getAuthRedirectUrl("reset"),
        "https://edusync-preview-123.vercel.app/reset",
      );
    } finally {
      (globalThis as any).window = origWindow;
    }
  });

  it("persists and restores signup wizard form state across steps and onboarding goals", () => {
    const origWindow = (globalThis as any).window;
    const sessMap = new Map<string, string>();
    const localMap = new Map<string, string>();
    try {
      (globalThis as any).window = {
        sessionStorage: {
          getItem: (k: string) => sessMap.get(k) ?? null,
          setItem: (k: string, v: string) => void sessMap.set(k, v),
          removeItem: (k: string) => void sessMap.delete(k),
        },
        localStorage: {
          getItem: (k: string) => localMap.get(k) ?? null,
          setItem: (k: string, v: string) => void localMap.set(k, v),
          removeItem: (k: string) => void localMap.delete(k),
        },
      };

      const draft = {
        ...DEFAULT_SIGNUP_WIZARD_STATE,
        step: 2 as const,
        name: "Tejaswi",
        email: "tejaswi@example.com",
        focusDomain: "Data" as const,
        proficiency: "Intermediate" as const,
        learningHours: 8,
      };
      saveSignupWizardState(draft);

      const loaded = loadSignupWizardState();
      assert.equal(loaded.step, 2);
      assert.equal(loaded.name, "Tejaswi");
      assert.equal(loaded.focusDomain, "Data");

      persistInitialOnboardingGoal(draft.email, draft);
      const savedSurvey = JSON.parse(
        localMap.get(`survey_answers_${draft.email}`) || "{}",
      );
      assert.equal(savedSurvey.focusDomain, "AI");
      assert.equal(savedSurvey.proficiency, "Intermediate");
      assert.equal(savedSurvey.learningHours, 8);
      assert.equal(localMap.get(`survey_completed_${draft.email}`), "true");

      clearSignupWizardState();
      assert.equal(loadSignupWizardState().step, 1);
    } finally {
      (globalThis as any).window = origWindow;
    }
  });

  it("returns static time-of-day greetings cleanly across hours", () => {
    assert.match(getTimeOfDayGreeting(9), /Good morning/);
    assert.match(getTimeOfDayGreeting(14), /Good afternoon/);
    assert.match(getTimeOfDayGreeting(19), /Good evening/);
    assert.match(getTimeOfDayGreeting(2), /Quiet hours/);
  });
});
