import React, { useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  CheckCircleFill,
  FileEarmarkPdf,
  Link45deg,
  PlusLg,
  Upload,
  XLg,
} from "react-bootstrap-icons";
import { SPRING_TOKENS } from "@/lib/motion";
import { usePreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { BadgeUnlockCard, triggerConfetti } from "@/components/motion";
import { ResourceCard } from "./ResourceCard";
import { EnrichedResource, inferEstimatedMinutes, inferResourceKind } from "./ResourceTypes";

export interface UploadPayload {
  mode: "link" | "file";
  url: string;
  title: string;
  description: string;
  subject: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  type: "Notes" | "PDF" | "Slides" | "Project";
  courseTitle: string;
  tags: string[];
  fileName: string;
  fileType: string | null;
  fileContent: string | null;
}

interface UploadResourceModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  availableCourses: string[];
  authorName: string;
  onSubmit: (payload: UploadPayload) => Promise<void>;
}

const SUGGESTED_TAGS = [
  "react",
  "css",
  "javascript",
  "typescript",
  "system-design",
  "git",
  "interview-prep",
  "ai-ml",
  "sql",
];

const STEPS = ["Source", "Details", "Preview", "Publish"] as const;

export function UploadResourceModal({
  open,
  onOpenChange,
  availableCourses,
  authorName,
  onSubmit,
}: UploadResourceModalProps) {
  const { prefersReducedMotion, haptic } = usePreferences();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState(0);
  const [mode, setMode] = useState<"link" | "file">("link");
  const [url, setUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileType, setFileType] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<string | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subject, setSubject] = useState("Frontend");
  const [level, setLevel] = useState<"Beginner" | "Intermediate" | "Advanced">("Beginner");
  const [type, setType] = useState<"Notes" | "PDF" | "Slides" | "Project">("Notes");
  const [courseTitle, setCourseTitle] = useState(availableCourses[0] || "Frontend Development");
  const [tags, setTags] = useState<string[]>(["react"]);
  const [tagInput, setTagInput] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const resetForm = () => {
    setStep(0);
    setMode("link");
    setUrl("");
    setFileName("");
    setFileType(null);
    setFileContent(null);
    setTitle("");
    setDescription("");
    setSubject("Frontend");
    setLevel("Beginner");
    setType("Notes");
    setCourseTitle(availableCourses[0] || "Frontend Development");
    setTags(["react"]);
    setTagInput("");
    setError(null);
    setUploadProgress(0);
    setIsSubmitting(false);
    setSubmitted(false);
  };

  const handleClose = (next: boolean) => {
    if (!next) resetForm();
    onOpenChange(next);
  };

  const readSelectedFile = (file: File) => {
    setError(null);
    setFileName(file.name);
    setFileType(file.type || "application/octet-stream");
    const reader = new FileReader();
    reader.onload = (ev) => {
      setFileContent((ev.target?.result as string) || "");
    };
    if (file.type.startsWith("text/") || file.name.endsWith(".md")) {
      reader.readAsText(file);
    } else {
      reader.readAsDataURL(file);
    }
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, ""));
    }
  };

  const validateStep = (targetStep: number): boolean => {
    setError(null);
    if (targetStep >= 1) {
      if (mode === "link") {
        if (!url.trim() || !/^https?:\/\/.+/i.test(url.trim())) {
          setError("Enter a valid URL starting with https:// or http://");
          haptic("error");
          return false;
        }
      } else if (!fileName) {
        setError("Attach or drop a document before continuing.");
        haptic("error");
        return false;
      }
    }
    if (targetStep >= 2) {
      if (!title.trim() || title.trim().length < 4) {
        setError("Enter a clear resource title (at least 4 characters).");
        haptic("error");
        return false;
      }
      if (!description.trim() || description.trim().length < 20) {
        setError("Add a helpful description (at least 20 characters).");
        haptic("error");
        return false;
      }
      if (!subject || !level) {
        setError("Select both a topic and a level.");
        haptic("error");
        return false;
      }
    }
    return true;
  };

  const addTag = (raw: string) => {
    const clean = raw.trim().toLowerCase().replace(/^#/, "");
    if (!clean || tags.includes(clean) || tags.length >= 6) return;
    setTags((prev) => [...prev, clean]);
    setTagInput("");
  };

  const handlePublish = async () => {
    setStep(3);
    setIsSubmitting(true);
    setUploadProgress(25);
    const timer = window.setInterval(() => {
      setUploadProgress((p) => (p < 85 ? p + 15 : p));
    }, 180);

    try {
      await onSubmit({
        mode,
        url: mode === "link" ? url.trim() : "",
        title: title.trim(),
        description: description.trim(),
        subject,
        level,
        type,
        courseTitle,
        tags,
        fileName: mode === "file" ? fileName : url.trim(),
        fileType,
        fileContent,
      });
      window.clearInterval(timer);
      setUploadProgress(100);
      setSubmitted(true);
      haptic("celebrate");
      triggerConfetti({ reducedMotion: prefersReducedMotion, particleCount: 65 });
    } catch (err: any) {
      window.clearInterval(timer);
      setError(err?.message || "Failed to publish resource.");
      setStep(2);
    } finally {
      setIsSubmitting(false);
    }
  };

  const previewResource: EnrichedResource = {
    id: `preview_${Date.now()}`,
    title: title.trim() || "Untitled Learning Resource",
    subject,
    level,
    type,
    author: authorName || "You",
    rating: 0,
    downloads: 0,
    trending: false,
    url: mode === "link" ? url.trim() : undefined,
    description:
      description.trim() ||
      "Shared study resource with practical examples and clear takeaways.",
    tags,
    ai_match_percentage: 0,
    is_ai_curated: false,
    fileName: fileName || undefined,
    kind: inferResourceKind({
      id: "preview",
      title: title || "Resource",
      subject,
      level,
      type,
      author: authorName,
      rating: 0,
      downloads: 0,
      trending: false,
      url: mode === "link" ? url : undefined,
      ai_match_percentage: 0,
      is_ai_curated: false,
    }),
    estimatedMinutes: inferEstimatedMinutes({
      id: "preview",
      title: title || "Resource",
      subject,
      level,
      type,
      author: authorName,
      rating: 0,
      downloads: 0,
      trending: false,
      ai_match_percentage: 0,
      is_ai_curated: false,
    }),
    isFree: true,
    isNew: true,
    isPendingReview: true,
    whatYouWillLearn: [],
    prerequisites: "",
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Share a Resource</DialogTitle>
          <DialogDescription>
            Contribute verified docs, notes, or study projects to the community library.
          </DialogDescription>
        </DialogHeader>

        {/* Stepper Header */}
        <div className="grid grid-cols-4 gap-2 py-2" aria-label="Upload steps">
          {STEPS.map((label, idx) => {
            const active = idx === step;
            const done = idx < step || submitted;
            return (
              <div key={label} className="space-y-1">
                <div
                  className={cn(
                    "h-1.5 rounded-full transition-colors",
                    done ? "bg-success" : active ? "bg-primary" : "bg-surface-2",
                  )}
                />
                <p
                  className={cn(
                    "text-[11px] font-semibold",
                    active ? "text-primary" : done ? "text-success" : "text-text-muted",
                  )}
                >
                  {idx + 1}. {label}
                </p>
              </div>
            );
          })}
        </div>

        {/* STEP 1: SOURCE */}
        {step === 0 && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setMode("link");
                  setError(null);
                }}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold transition-colors cursor-pointer",
                  mode === "link"
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-surface-2/50 text-text-muted hover:text-text",
                )}
              >
                <Link45deg className="h-4 w-4" />
                <span>Paste Web Link</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("file");
                  setError(null);
                }}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold transition-colors cursor-pointer",
                  mode === "file"
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-surface-2/50 text-text-muted hover:text-text",
                )}
              >
                <Upload className="h-4 w-4" />
                <span>Upload Document</span>
              </button>
            </div>

            {mode === "link" ? (
              <Input
                label="Resource URL"
                placeholder="https://react.dev/learn/..."
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  setError(null);
                }}
                leftIcon={<Link45deg className="h-4 w-4" />}
                error={error || undefined}
                hint="Only verified public learning links (https://) are accepted."
              />
            ) : (
              <div>
                <motion.div
                  animate={
                    isDraggingOver && !prefersReducedMotion
                      ? { scale: 1.01 }
                      : { scale: 1 }
                  }
                  transition={SPRING_TOKENS.snappy}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingOver(true);
                  }}
                  onDragLeave={() => setIsDraggingOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingOver(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) readSelectedFile(file);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={cn(
                    "flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-8 text-center cursor-pointer transition-colors",
                    isDraggingOver
                      ? "border-primary bg-primary/10"
                      : "border-border bg-surface-2/40 hover:border-primary/50",
                  )}
                >
                  <FileEarmarkPdf className="h-8 w-8 text-primary" />
                  <p className="text-sm font-semibold text-text">
                    {fileName ? fileName : "Drag & drop PDF, Markdown, or Slides here"}
                  </p>
                  <p className="text-xs text-text-muted">
                    {fileName ? "Click to replace file" : "Or click to browse from your device"}
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md,.png,.jpg"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) readSelectedFile(f);
                    }}
                  />
                </motion.div>
                {error && <p className="mt-2 text-xs font-medium text-danger">{error}</p>}
              </div>
            )}
          </div>
        )}

        {/* STEP 2: DETAILS */}
        {step === 1 && (
          <div className="space-y-4">
            <Input
              label="Title"
              placeholder="e.g., React Server Components Visual Guide"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setError(null);
              }}
              error={error || undefined}
            />

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="upload-desc" className="block text-xs font-semibold text-text">
                  Description (min 20 characters)
                </label>
                <span className="text-[11px] text-text-muted tabular-nums">
                  {description.trim().length}/20+
                </span>
              </div>
              <textarea
                id="upload-desc"
                rows={3}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  setError(null);
                }}
                placeholder="Summarize what a learner will get from this resource..."
                className="w-full rounded-xl border border-border bg-surface p-3 text-sm text-text placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-text">Topic</span>
                <Select value={subject} onValueChange={setSubject}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["Frontend", "Backend", "Mobile", "AI", "General"].map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-text">Level</span>
                <Select value={level} onValueChange={(v) => setLevel(v as any)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["Beginner", "Intermediate", "Advanced"].map((lvl) => (
                      <SelectItem key={lvl} value={lvl}>
                        {lvl}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-text">Format</span>
                <Select value={type} onValueChange={(v) => setType(v as any)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["Notes", "PDF", "Slides", "Project"].map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-text">Linked Course</span>
              <Select value={courseTitle} onValueChange={setCourseTitle}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {availableCourses.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Tags Combobox with Chips */}
            <div className="space-y-2">
              <label htmlFor="tag-combobox" className="block text-xs font-semibold text-text">
                Tags (up to 6)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary"
                  >
                    #{tag}
                    <button
                      type="button"
                      aria-label={`Remove ${tag}`}
                      onClick={() => setTags((prev) => prev.filter((t) => t !== tag))}
                      className="cursor-pointer hover:text-danger"
                    >
                      <XLg className="h-2.5 w-2.5" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <Input
                  id="tag-combobox"
                  placeholder="Type a tag and press Enter..."
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addTag(tagInput);
                    }
                  }}
                />
                <Button type="button" variant="outline" onClick={() => addTag(tagInput)}>
                  <PlusLg className="h-4 w-4" />
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SUGGESTED_TAGS.filter((t) => !tags.includes(t))
                  .slice(0, 5)
                  .map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => addTag(suggestion)}
                      className="rounded-full border border-border bg-surface-2 px-2 py-0.5 text-[11px] text-text-muted hover:text-text cursor-pointer"
                    >
                      + {suggestion}
                    </button>
                  ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: PREVIEW */}
        {step === 2 && (
          <div className="space-y-3">
            <p className="text-xs text-text-muted">
              This is how your card will appear in Resource Hub (marked as{" "}
              <span className="font-semibold text-warning">Pending review</span> on your feed):
            </p>
            <div className="pointer-events-none">
              <ResourceCard
                resource={previewResource}
                variant="grid"
                isSaved={false}
                isOpened={false}
                progress="not-started"
                collections={[]}
                onInspect={() => {}}
                onOpenExternal={() => {}}
                onToggleSave={() => {}}
                onDismiss={() => {}}
                onShare={() => {}}
                onCopyLink={() => {}}
                onAddToPlan={() => {}}
                onAddToCollection={() => {}}
                onReport={() => {}}
              />
            </div>
            {error && <p className="text-xs font-medium text-danger">{error}</p>}
          </div>
        )}

        {/* STEP 4: SUBMIT */}
        {step === 3 && (
          <div className="space-y-4 py-3">
            {!submitted ? (
              <div className="space-y-3">
                <p className="text-sm font-semibold text-text">
                  Publishing your resource...
                </p>
                <Progress value={uploadProgress} size="lg" />
                <p className="text-xs text-text-muted">
                  Syncing metadata and checking link formatting.
                </p>
              </div>
            ) : (
              <BadgeUnlockCard
                title="Resource Published!"
                category="Community Contribution"
                description={`"${title}" is now live with Pending review status on your Resource Hub.`}
                icon={<CheckCircleFill className="h-6 w-6" />}
              />
            )}
          </div>
        )}

        <DialogFooter className="gap-2">
          {step > 0 && step < 3 && (
            <Button variant="outline" onClick={() => setStep((s) => s - 1)}>
              Back
            </Button>
          )}
          {step < 2 && (
            <Button
              onClick={() => {
                if (validateStep(step + 1)) setStep((s) => s + 1);
              }}
            >
              Continue
            </Button>
          )}
          {step === 2 && (
            <Button onClick={handlePublish} loading={isSubmitting}>
              Publish Resource
            </Button>
          )}
          {step === 3 && submitted && (
            <Button onClick={() => handleClose(false)}>Done</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
