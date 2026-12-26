import React, { useEffect, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { QRCodeSVG } from "qrcode.react";
import { motion } from "framer-motion";
import {
  CameraFill,
  Check2,
  Clipboard,
  Fire,
  LightningChargeFill,
  LockFill,
  MortarboardFill,
  PlusLg,
  Share,
  Stars,
  TrophyFill,
  Upload,
  XLg,
} from "react-bootstrap-icons";
import { SPRING_TOKENS } from "@/lib/motion";
import { usePreferences } from "@/lib/preferences";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button, type ButtonStatus } from "@/components/ui/button";
import {
  isValidOptionalHttpsUrl,
  sanitizeHttpsUrl,
  validatePortfolioUsername,
} from "@/lib/public-portfolio";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { triggerConfetti } from "@/components/motion";
import {
  BadgeRarity,
  EnrichedAchievement,
  ProfileExtensionState,
  ProfileProject,
} from "./ProfileTypes";

// ============================================================================
// 1. AVATAR UPLOAD & CROP MODAL
// ============================================================================
export function AvatarCropModal({
  open,
  onOpenChange,
  currentAvatar,
  onSave,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  currentAvatar?: string;
  onSave: (dataUrl: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [src, setSrc] = useState<string | undefined>(currentAvatar);
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);

  useEffect(() => {
    setSrc(currentAvatar);
    setZoom(1);
    setOffsetX(0);
    setOffsetY(0);
  }, [currentAvatar, open]);

  const handleFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      setSrc(e.target?.result as string);
      setZoom(1);
      setOffsetX(0);
      setOffsetY(0);
    };
    reader.readAsDataURL(file);
  };

  const handleApply = () => {
    if (!src) return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const size = 256;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const baseScale = Math.max(size / img.width, size / img.height) * zoom;
      const drawW = img.width * baseScale;
      const drawH = img.height * baseScale;
      const dx = (size - drawW) / 2 + (offsetX / 100) * size * 0.4;
      const dy = (size - drawH) / 2 + (offsetY / 100) * size * 0.4;

      ctx.drawImage(img, dx, dy, drawW, drawH);
      onSave(canvas.toDataURL("image/png"));
      onOpenChange(false);
    };
    img.src = src;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Update Profile Photo</DialogTitle>
          <DialogDescription>
            Upload an image and adjust zoom and framing before saving.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex justify-center">
            <div className="relative h-48 w-48 overflow-hidden rounded-full border-2 border-primary bg-surface-2 shadow-inner">
              {src ? (
                <img
                  src={src}
                  alt="Crop preview"
                  style={{
                    transform: `translate(${offsetX * 0.4}%, ${offsetY * 0.4}%) scale(${zoom})`,
                  }}
                  className="h-full w-full object-cover transition-transform duration-75"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-text-muted">
                  <CameraFill className="h-7 w-7" />
                  <span className="text-xs font-medium">No photo selected</span>
                </div>
              )}
            </div>
          </div>

          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
            }}
          />

          <Button
            type="button"
            variant="outline"
            onClick={() => fileRef.current?.click()}
            className="w-full rounded-xl gap-2"
          >
            <Upload className="h-4 w-4" />
            <span>{src ? "Choose different photo" : "Upload photo"}</span>
          </Button>

          {src && (
            <div className="space-y-2.5 rounded-xl border border-border bg-surface-2/50 p-3">
              <label className="block text-xs font-semibold text-text">
                Zoom ({zoom.toFixed(1)}x)
                <input
                  type="range"
                  min={1}
                  max={2.5}
                  step={0.1}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="mt-1 w-full accent-primary cursor-pointer"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-[11px] font-medium text-text-muted">
                  Horizontal
                  <input
                    type="range"
                    min={-50}
                    max={50}
                    value={offsetX}
                    onChange={(e) => setOffsetX(Number(e.target.value))}
                    className="mt-1 w-full accent-primary cursor-pointer"
                  />
                </label>
                <label className="block text-[11px] font-medium text-text-muted">
                  Vertical
                  <input
                    type="range"
                    min={-50}
                    max={50}
                    value={offsetY}
                    onChange={(e) => setOffsetY(Number(e.target.value))}
                    className="mt-1 w-full accent-primary cursor-pointer"
                  />
                </label>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleApply} disabled={!src}>
            Save Photo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================================
// 2. EDIT PROFILE DRAWER (Desktop Right Sheet / Mobile Bottom Sheet)
// ============================================================================
export function EditProfileDrawer({
  open,
  onOpenChange,
  initialFocus,
  ext,
  onSave,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  initialFocus?: "basics" | "links";
  ext: ProfileExtensionState;
  onSave: (patch: Partial<ProfileExtensionState>) => void;
}) {
  const isMobile = useIsMobile();
  const [username, setUsername] = useState(ext.username);
  const [headline, setHeadline] = useState(ext.headline);
  const [location, setLocation] = useState(ext.location);
  const [targetRole, setTargetRole] = useState(ext.targetRole);
  const [bio, setBio] = useState(ext.bio);
  const [openToWork, setOpenToWork] = useState(ext.openToOpportunities);
  const [github, setGithub] = useState(ext.links.github || "");
  const [linkedin, setLinkedin] = useState(ext.links.linkedin || "");
  const [website, setWebsite] = useState(ext.links.website || "");
  const [error, setError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<ButtonStatus>("idle");

  useEffect(() => {
    setUsername(ext.username);
    setHeadline(ext.headline);
    setLocation(ext.location);
    setTargetRole(ext.targetRole);
    setBio(ext.bio);
    setOpenToWork(ext.openToOpportunities);
    setGithub(ext.links.github || "");
    setLinkedin(ext.links.linkedin || "");
    setWebsite(ext.links.website || "");
    setError(null);
    setSaveStatus("idle");
  }, [ext, open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const usernameCheck = validatePortfolioUsername(username);
    if (!usernameCheck.valid) {
      setError(usernameCheck.error || "Invalid username.");
      return;
    }
    if (!headline.trim()) {
      setError("Please add a short headline.");
      return;
    }
    if (
      !isValidOptionalHttpsUrl(github) ||
      !isValidOptionalHttpsUrl(linkedin) ||
      !isValidOptionalHttpsUrl(website)
    ) {
      setError("Links must start with https:// (for example https://github.com/name)");
      return;
    }

    setSaveStatus("loading");
    window.setTimeout(() => {
      onSave({
        username: usernameCheck.normalized,
        headline: headline.trim(),
        location: location.trim(),
        targetRole: targetRole.trim(),
        bio: bio.trim(),
        openToOpportunities: openToWork,
        links: {
          github: sanitizeHttpsUrl(github) || undefined,
          linkedin: sanitizeHttpsUrl(linkedin) || undefined,
          website: sanitizeHttpsUrl(website) || undefined,
        },
      });
      setSaveStatus("success");
      toast.success("Profile saved");
      window.setTimeout(() => {
        onOpenChange(false);
      }, 650);
    }, 280);
  };

  const formBody = (
    <form onSubmit={handleSubmit} className="space-y-4 pb-6">
      <Input
        label="Username (public URL)"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        hint={`Shareable link: /u/${username || "student"}`}
      />

      <Input
        label="Headline"
        placeholder="e.g., Frontend Developer in training"
        value={headline}
        onChange={(e) => {
          setHeadline(e.target.value);
          setError(null);
        }}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Input
          label="Target Role"
          placeholder="e.g., Frontend Engineer"
          value={targetRole}
          onChange={(e) => setTargetRole(e.target.value)}
        />
        <Input
          label="Location"
          placeholder="e.g., Bengaluru, IN (Remote)"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="edit-bio" className="block text-xs font-semibold text-text">
          Bio
        </label>
        <textarea
          id="edit-bio"
          rows={3}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="Share what you're building, technologies you focus on, and roles you're targeting..."
          className="w-full rounded-xl border border-border bg-surface p-3 text-sm text-text placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      <div className="flex items-center justify-between rounded-xl border border-border bg-surface-2/50 p-3">
        <div>
          <p className="text-xs font-semibold text-text">Open to opportunities</p>
          <p className="text-[11px] text-text-muted">
            Allow recruiters to see your portfolio &amp; verified skills.
          </p>
        </div>
        <Switch
          checked={openToWork}
          onCheckedChange={setOpenToWork}
          aria-label="Toggle open to opportunities"
        />
      </div>

      <div className="space-y-3 pt-2 border-t border-border">
        <p className="font-display text-xs font-bold uppercase tracking-wider text-text-muted">
          Social &amp; Portfolio Links
        </p>
        <Input
          label="GitHub URL"
          autoFocus={initialFocus === "links"}
          placeholder="https://github.com/username"
          value={github}
          onChange={(e) => {
            setGithub(e.target.value);
            setError(null);
          }}
        />
        <Input
          label="LinkedIn URL"
          placeholder="https://linkedin.com/in/username"
          value={linkedin}
          onChange={(e) => {
            setLinkedin(e.target.value);
            setError(null);
          }}
        />
        <Input
          label="Personal Website"
          placeholder="https://yoursite.dev"
          value={website}
          onChange={(e) => {
            setWebsite(e.target.value);
            setError(null);
          }}
        />
      </div>

      {error && <p className="text-xs font-medium text-danger">{error}</p>}

      <div className="flex items-center justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button type="submit" status={saveStatus} successLabel="Saved">
          Save changes
        </Button>
      </div>
    </form>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="max-h-[90vh]">
          <DrawerHeader>
            <DrawerTitle>Edit Profile</DrawerTitle>
            <DrawerDescription>Update your career identity, bio, and links.</DrawerDescription>
          </DrawerHeader>
          <div className="overflow-y-auto px-4">{formBody}</div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col border-l border-border bg-surface text-text shadow-2xl data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right duration-200"
        >
          <DialogPrimitive.Title className="sr-only">Edit Profile</DialogPrimitive.Title>
          <div className="flex items-center justify-between border-b border-border px-6 py-4">
            <span className="font-display text-base font-bold text-text">Edit Profile</span>
            <DialogPrimitive.Close
              aria-label="Close edit profile"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface text-text-muted hover:bg-surface-2 hover:text-text cursor-pointer"
            >
              <XLg className="h-4 w-4" />
            </DialogPrimitive.Close>
          </div>
          <div className="flex-1 overflow-y-auto px-6 py-5">{formBody}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

// ============================================================================
// 3. SHARE PROFILE & QR CODE MODAL
// ============================================================================
export function ShareProfileModal({
  open,
  onOpenChange,
  username,
  name,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  username: string;
  name: string;
}) {
  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://edusync-black.vercel.app";
  const shareUrl = `${origin}/u/${username}`;
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success("Public profile URL copied");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.info(shareUrl);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm text-center">
        <DialogHeader className="items-center text-center">
          <DialogTitle>Share {name}&apos;s Portfolio</DialogTitle>
          <DialogDescription>
            Recruiters and peers can scan this QR code or open your public URL.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4 py-2">
          <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
            <QRCodeSVG value={shareUrl} size={160} level="M" />
          </div>

          <div className="flex w-full items-center gap-2 rounded-xl border border-border bg-surface-2 px-3 py-2">
            <span className="flex-1 truncate text-left text-xs font-medium text-text">
              {shareUrl}
            </span>
            <Button size="xs" onClick={handleCopy} className="rounded-lg gap-1 shrink-0">
              {copied ? <Check2 className="h-3.5 w-3.5" /> : <Clipboard className="h-3.5 w-3.5" />}
              <span>{copied ? "Copied" : "Copy"}</span>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================================
// 4. ADD PROJECT STEPPER MODAL
// ============================================================================
export function AddProjectModal({
  open,
  onOpenChange,
  onAdd,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onAdd: (proj: Omit<ProfileProject, "id" | "createdAt">) => void;
}) {
  const [step, setStep] = useState(0);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [techInput, setTechInput] = useState("");
  const [tech, setTech] = useState<string[]>(["React", "TypeScript"]);
  const [githubUrl, setGithubUrl] = useState("");
  const [liveUrl, setLiveUrl] = useState("");
  const [status, setStatus] = useState<"in-progress" | "completed">("completed");
  const [coverToken, setCoverToken] =
    useState<ProfileProject["coverToken"]>("primary");
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setStep(0);
    setTitle("");
    setDescription("");
    setTech(["React", "TypeScript"]);
    setTechInput("");
    setGithubUrl("");
    setLiveUrl("");
    setStatus("completed");
    setCoverToken("primary");
    setError(null);
  };

  const addTech = (raw: string) => {
    const clean = raw.trim();
    if (!clean || tech.includes(clean) || tech.length >= 6) return;
    setTech((p) => [...p, clean]);
    setTechInput("");
  };

  const handleNext = () => {
    setError(null);
    if (step === 0) {
      if (title.trim().length < 3 || description.trim().length < 15) {
        setError("Enter a title (3+ chars) and short description (15+ chars).");
        return;
      }
      setStep(1);
    } else if (step === 1) {
      setStep(2);
    }
  };

  const handleFinish = () => {
    onAdd({
      title: title.trim(),
      description: description.trim(),
      tech,
      githubUrl: githubUrl.trim() || undefined,
      liveUrl: liveUrl.trim() || undefined,
      status,
      coverToken,
    });
    toast.success("Project added to your portfolio");
    reset();
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Add Portfolio Project</DialogTitle>
          <DialogDescription>
            Step {step + 1} of 3 — showcase real work to hiring teams.
          </DialogDescription>
        </DialogHeader>

        {step === 0 && (
          <div className="space-y-4">
            <Input
              label="Project Title"
              placeholder="e.g., Real-time Task Collaboration Board"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setError(null);
              }}
            />
            <div className="space-y-1.5">
              <label htmlFor="proj-desc" className="block text-xs font-semibold text-text">
                Short Description
              </label>
              <textarea
                id="proj-desc"
                rows={3}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  setError(null);
                }}
                placeholder="What problem does it solve and what was your contribution?"
                className="w-full rounded-xl border border-border bg-surface p-3 text-sm text-text placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="proj-tech" className="block text-xs font-semibold text-text">
                Tech Stack
              </label>
              <div className="flex flex-wrap gap-1.5">
                {tech.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary"
                  >
                    {t}
                    <button
                      type="button"
                      onClick={() => setTech((p) => p.filter((x) => x !== t))}
                      className="cursor-pointer"
                    >
                      <XLg className="h-2.5 w-2.5" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <Input
                  id="proj-tech"
                  placeholder="Add technology (e.g. Tailwind, Node.js)"
                  value={techInput}
                  onChange={(e) => setTechInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addTech(techInput);
                    }
                  }}
                />
                <Button type="button" variant="outline" onClick={() => addTech(techInput)}>
                  <PlusLg className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <Input
              label="GitHub Repository URL"
              placeholder="https://github.com/..."
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
            />
            <Input
              label="Live Demo URL"
              placeholder="https://..."
              value={liveUrl}
              onChange={(e) => setLiveUrl(e.target.value)}
            />
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-text">Project Status</span>
              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    { id: "completed", label: "Completed" },
                    { id: "in-progress", label: "In progress" },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStatus(s.id)}
                    className={cn(
                      "rounded-xl border p-3 text-xs font-semibold cursor-pointer",
                      status === s.id
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-surface text-text-muted",
                    )}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-text">Cover Accent</span>
              <div className="flex flex-wrap gap-2">
                {(["primary", "accent", "success", "warning"] as const).map((tok) => (
                  <button
                    key={tok}
                    type="button"
                    onClick={() => setCoverToken(tok)}
                    className={cn(
                      "flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold capitalize cursor-pointer",
                      coverToken === tok
                        ? "border-primary bg-primary/10 text-text"
                        : "border-border bg-surface text-text-muted",
                    )}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full"
                      style={{ backgroundColor: `var(--${tok})` }}
                    />
                    {tok}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {error && <p className="text-xs font-medium text-danger">{error}</p>}

        <DialogFooter>
          {step > 0 && (
            <Button variant="outline" onClick={() => setStep((s) => s - 1)}>
              Back
            </Button>
          )}
          {step < 2 ? (
            <Button onClick={handleNext}>Continue</Button>
          ) : (
            <Button onClick={handleFinish}>Add Project</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================================
// 5. BADGE DETAIL DIALOG
// ============================================================================
export function BadgeIcon({
  iconKey,
  className,
}: {
  iconKey: EnrichedAchievement["iconKey"];
  className?: string;
}) {
  switch (iconKey) {
    case "fire":
      return <Fire className={className} aria-hidden="true" />;
    case "bolt":
      return <LightningChargeFill className={className} aria-hidden="true" />;
    case "mortarboard":
      return <MortarboardFill className={className} aria-hidden="true" />;
    case "stars":
      return <Stars className={className} aria-hidden="true" />;
    case "trophy":
    default:
      return <TrophyFill className={className} aria-hidden="true" />;
  }
}

export const RARITY_STYLES: Record<
  BadgeRarity,
  { colorVar: string; badgeVariant: "secondary" | "subtle" | "accent" | "warning" }
> = {
  Common: { colorVar: "var(--text-muted)", badgeVariant: "secondary" },
  Rare: { colorVar: "var(--primary)", badgeVariant: "subtle" },
  Epic: { colorVar: "var(--accent)", badgeVariant: "accent" },
  Legendary: { colorVar: "var(--warning)", badgeVariant: "warning" },
};

export function BadgeDetailModal({
  badge,
  open,
  onOpenChange,
}: {
  badge: EnrichedAchievement | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const { prefersReducedMotion } = usePreferences();

  useEffect(() => {
    if (open && badge?.unlocked) {
      triggerConfetti({ reducedMotion: prefersReducedMotion, particleCount: 50 });
    }
  }, [open, badge?.id, badge?.unlocked, prefersReducedMotion]);

  if (!badge) return null;
  const rarityMeta = RARITY_STYLES[badge.rarity];
  const pct = Math.min(100, Math.round((badge.currentValue / Math.max(1, badge.threshold)) * 100));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm text-center">
        <DialogHeader className="items-center text-center">
          <motion.div
            initial={prefersReducedMotion ? false : { rotateY: 90, scale: 0.85 }}
            animate={{ rotateY: 0, scale: 1 }}
            transition={SPRING_TOKENS.bouncy}
            className="mb-3 flex h-20 w-20 items-center justify-center rounded-full border-2 shadow-md"
            style={{
              borderColor: rarityMeta.colorVar,
              background: `linear-gradient(135deg, color-mix(in srgb, ${rarityMeta.colorVar} 20%, var(--surface)), var(--surface))`,
              color: badge.unlocked ? rarityMeta.colorVar : "var(--text-muted)",
            }}
          >
            {badge.unlocked ? (
              <BadgeIcon iconKey={badge.iconKey} className="h-9 w-9" />
            ) : (
              <LockFill className="h-8 w-8" />
            )}
          </motion.div>

          <Badge variant={rarityMeta.badgeVariant} size="sm">
            {badge.rarity}
          </Badge>
          <DialogTitle className="mt-1 text-lg">{badge.title}</DialogTitle>
          <DialogDescription>{badge.requirement}</DialogDescription>
        </DialogHeader>

        <div className="space-y-2 rounded-xl border border-border bg-surface-2/60 p-3.5 text-left">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-text">{badge.unlocked ? "Unlocked" : "Progress"}</span>
            <span className="tabular-nums text-primary">
              {Math.min(badge.currentValue, badge.threshold).toLocaleString()} /{" "}
              {badge.threshold.toLocaleString()}
            </span>
          </div>
          <Progress value={pct} variant={badge.unlocked ? "success" : "default"} size="md" />
          {badge.unlocked && badge.earnedDate && (
            <p className="text-[11px] text-text-muted">Earned {badge.earnedDate}</p>
          )}
        </div>

        <DialogFooter className="sm:justify-center">
          <Button
            variant="outline"
            onClick={() => {
              navigator.clipboard?.writeText(
                `I'm working on the "${badge.title}" badge on EduSync!`,
              );
              toast.success("Badge summary copied");
            }}
            className="gap-1.5"
          >
            <Share className="h-3.5 w-3.5" />
            <span>Share badge</span>
          </Button>
          <Button onClick={() => onOpenChange(false)}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
