import React, { useState } from "react";
import { Award, CheckCircle2, Flame, Sparkles, TrendingUp, Zap } from "lucide-react";
import { usePreferences } from "@/lib/preferences";
import { Button, type ButtonStatus } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress, ProgressRing } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AnimatedNumber,
  BadgeUnlockCard,
  LevelUpModal,
  SegmentedControl,
  StaggerItem,
  StaggerList,
  StreakFlame,
  triggerConfetti,
} from "@/components/motion";

interface MotionShowcaseModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MotionShowcaseModal({ open, onOpenChange }: MotionShowcaseModalProps) {
  const prefs = usePreferences();
  const [xp, setXp] = useState(1420);
  const [careerScore, setCareerScore] = useState(74);
  const [streak, setStreak] = useState(5);
  const [viewMode, setViewMode] = useState<"overview" | "buttons" | "celebrations">("overview");
  const [ctaStatus, setCtaStatus] = useState<ButtonStatus>("idle");
  const [levelUpOpen, setLevelUpOpen] = useState(false);
  const [badgeKey, setBadgeKey] = useState(0);

  const handleMorphDemo = () => {
    if (ctaStatus !== "idle") return;
    setCtaStatus("loading");
    window.setTimeout(() => {
      setCtaStatus("success");
      setXp((prev) => prev + 120);
      setCareerScore((prev) => Math.min(100, prev + 4));
      window.setTimeout(() => setCtaStatus("idle"), 1400);
    }, 900);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center gap-2">
              <Badge variant="subtle">Phase A · Motion System</Badge>
            </div>
            <DialogTitle className="text-xl">Motion &amp; Interaction Preview</DialogTitle>
            <DialogDescription>
              Spring physics (`snappy`, `smooth`, `bouncy`), sliding `layoutId` indicators,
              animated counters, and `prefers-reduced-motion` support.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 pt-1">
            {/* Motion & Haptics Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-2/60 p-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-text">Motion:</span>
                <SegmentedControl
                  size="sm"
                  aria-label="Motion level"
                  value={prefs.motionLevel}
                  onValueChange={prefs.setMotionLevel}
                  options={[
                    { value: "full", label: "Full" },
                    { value: "reduced", label: "Reduced" },
                    { value: "off", label: "Off" },
                  ]}
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-text cursor-pointer">
                <Switch
                  checked={prefs.hapticsEnabled}
                  onCheckedChange={prefs.setHapticsEnabled}
                  aria-label="Toggle haptics"
                />
                <span>Haptics</span>
              </label>
            </div>

            {/* Sliding Tabs (layoutId) */}
            <Tabs
              value={viewMode}
              onValueChange={(v) => setViewMode(v as any)}
              className="w-full"
            >
              <TabsList className="w-full grid grid-cols-3">
                <TabsTrigger value="overview">Counters &amp; Rings</TabsTrigger>
                <TabsTrigger value="buttons">Buttons &amp; Cards</TabsTrigger>
                <TabsTrigger value="celebrations">Celebrations</TabsTrigger>
              </TabsList>

              <TabsContent value="overview" className="space-y-4 pt-2">
                <StaggerList className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <StaggerItem>
                    <Card padding="sm" className="space-y-1">
                      <span className="text-xs font-medium text-text-muted flex items-center gap-1">
                        <Zap className="h-3.5 w-3.5 text-primary" />
                        Total XP
                      </span>
                      <div className="font-display text-2xl font-bold text-text">
                        <AnimatedNumber value={xp} suffix=" XP" />
                      </div>
                      <Progress value={Math.min(100, Math.round((xp % 2000) / 20))} size="sm" />
                    </Card>
                  </StaggerItem>

                  <StaggerItem>
                    <Card padding="sm" className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-medium text-text-muted flex items-center gap-1">
                          <TrendingUp className="h-3.5 w-3.5 text-success" />
                          Career Fit
                        </span>
                        <div className="font-display text-2xl font-bold text-text mt-1">
                          <AnimatedNumber value={careerScore} suffix="%" />
                        </div>
                      </div>
                      <ProgressRing value={careerScore} size={56} strokeWidth={5} />
                    </Card>
                  </StaggerItem>

                  <StaggerItem>
                    <Card padding="sm" className="space-y-2">
                      <span className="text-xs font-medium text-text-muted flex items-center gap-1">
                        <Flame className="h-3.5 w-3.5 text-warning" />
                        Study Streak
                      </span>
                      <div className="flex items-center justify-between">
                        <StreakFlame streak={streak} />
                        <span className="text-xs text-text-muted tabular-nums">
                          <AnimatedNumber value={streak} suffix="d" />
                        </span>
                      </div>
                    </Card>
                  </StaggerItem>
                </StaggerList>

                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => setXp((v) => v + 250)}>
                    +250 XP
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setCareerScore((v) => (v >= 96 ? 45 : v + 8))}
                  >
                    +8% Career Fit
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setStreak((v) => (v >= 15 ? 1 : v + 3))}
                  >
                    Grow Streak Flame
                  </Button>
                </div>
              </TabsContent>

              <TabsContent value="buttons" className="space-y-4 pt-2">
                <div className="flex flex-wrap items-center gap-3">
                  <Button magnetic onClick={handleMorphDemo} status={ctaStatus} successLabel="Saved">
                    <Sparkles className="h-4 w-4" />
                    Magnetic Morph CTA
                  </Button>
                  <Button variant="outline" onClick={() => prefs.haptic("error")}>
                    Trigger Error Haptic
                  </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Card variant="interactive" tilt>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-primary" />
                        3D Tilt Featured Card
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="text-xs text-text-muted">
                      Move your cursor across this card on desktop to feel spring-damped parallax
                      tilt and hover lift.
                    </CardContent>
                  </Card>

                  <Card variant="interactive">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">Hover Lift &amp; Tap Feedback</CardTitle>
                    </CardHeader>
                    <CardContent className="text-xs text-text-muted">
                      Interactive cards lift smoothly on hover and compress gently on press.
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              <TabsContent value="celebrations" className="space-y-4 pt-2">
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    onClick={() => {
                      prefs.haptic("celebrate");
                      triggerConfetti({ reducedMotion: prefs.prefersReducedMotion });
                    }}
                  >
                    Confetti Burst
                  </Button>
                  <Button size="sm" variant="accent" onClick={() => setLevelUpOpen(true)}>
                    Open Level-Up Modal
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setBadgeKey((k) => k + 1)}
                  >
                    Replay Badge Unlock
                  </Button>
                </div>

                <BadgeUnlockCard
                  key={badgeKey}
                  title="React Architecture Verified"
                  description="Completed state management & performance quiz with 94% accuracy."
                  icon={<Award className="h-6 w-6" />}
                />
              </TabsContent>
            </Tabs>
          </div>
        </DialogContent>
      </Dialog>

      <LevelUpModal
        open={levelUpOpen}
        onOpenChange={setLevelUpOpen}
        level={6}
        title="Full-Stack Apprentice"
        xpEarned={350}
        xpProgressPercent={78}
        nextLevelXp={3000}
      />
    </>
  );
}
