import React, { useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ResourceCollection } from "./ResourceTypes";

interface CollectionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (col: Omit<ResourceCollection, "id" | "resourceIds">) => void;
}

const EMOJIS = ["📚", "⚡", "🎯", "🚀", "🧠", "🛠️", "💼", "✨"];
const COLORS: Array<{ id: ResourceCollection["colorToken"]; label: string; varName: string }> = [
  { id: "primary", label: "Primary", varName: "var(--primary)" },
  { id: "accent", label: "Accent", varName: "var(--accent)" },
  { id: "success", label: "Success", varName: "var(--success)" },
  { id: "warning", label: "Warning", varName: "var(--warning)" },
];

export function CollectionModal({ open, onOpenChange, onCreate }: CollectionModalProps) {
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("📚");
  const [colorToken, setColorToken] = useState<ResourceCollection["colorToken"]>("primary");
  const [isPublic, setIsPublic] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Please enter a collection name.");
      return;
    }
    onCreate({
      name: name.trim(),
      emoji,
      colorToken,
      isPublic,
      isCustom: true,
    });
    setName("");
    setEmoji("📚");
    setColorToken("primary");
    setIsPublic(false);
    setError(null);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Create Collection</DialogTitle>
            <DialogDescription>
              Group guides, courses, and practice docs into a focused study playlist.
            </DialogDescription>
          </DialogHeader>

          <Input
            label="Collection Name"
            placeholder="e.g., Frontend Interview Sprint"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            error={error || undefined}
          />

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-text">Icon</span>
            <div className="flex flex-wrap gap-2">
              {EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setEmoji(em)}
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-xl border text-lg transition-all cursor-pointer",
                    emoji === em
                      ? "border-primary bg-primary/12 scale-105"
                      : "border-border bg-surface-2 hover:bg-surface",
                  )}
                >
                  {em}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-text">Accent Color</span>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setColorToken(c.id)}
                  className={cn(
                    "flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                    colorToken === c.id
                      ? "border-primary bg-primary/10 text-text"
                      : "border-border bg-surface text-text-muted",
                  )}
                >
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: c.varName }}
                  />
                  <span>{c.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-border bg-surface-2/50 p-3">
            <div>
              <p className="text-xs font-semibold text-text">Public collection</p>
              <p className="text-[11px] text-text-muted">
                Allow peers to view this collection on your profile.
              </p>
            </div>
            <Switch
              checked={isPublic}
              onCheckedChange={setIsPublic}
              aria-label="Toggle public collection"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Collection</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
