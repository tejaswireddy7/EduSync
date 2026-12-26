import React from "react";
import { OnboardingWizard } from "../components/onboarding/OnboardingWizard";

export default function OnboardingScreen() {
  const isRetake =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("retake") === "1";

  return <OnboardingWizard isRetake={isRetake} />;
}
