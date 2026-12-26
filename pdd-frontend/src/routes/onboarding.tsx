import { createFileRoute } from "@tanstack/react-router";
import { OnboardingWizard } from "../components/onboarding/OnboardingWizard";

export const Route = createFileRoute("/onboarding")({
  validateSearch: (search: Record<string, unknown>): { retake?: string } => ({
    retake: typeof search.retake === "string" ? search.retake : undefined,
  }),
  component: OnboardingRoute,
});

function OnboardingRoute() {
  const { retake } = Route.useSearch();
  return <OnboardingWizard isRetake={retake === "1"} />;
}
