"use client";
// Stage 3: the plus and the minus on the industries. Adding opens a small form (type one, or pick one
// from the list). Removing always asks first, and says what would go and what would stay.
import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { CUSTOM_DESCRIPTION_MAX, CUSTOM_NAME_MAX, INDUSTRIES, type Industry } from "../../../../config/tank/industries";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { IndustryIcon } from "./icons";

/** "Are you sure?" before an industry leaves the board. */
export function RemoveIndustryDialog({ industry, goes, stays, onConfirm, onCancel }: { industry: Industry | null; goes: number; stays: number; onConfirm: (industry: Industry) => void; onCancel: () => void }) {
  const plural = (n: number) => `${n} idea${n === 1 ? "" : "s"}`;
  return (
    <Dialog open={!!industry} onOpenChange={(open) => !open && onCancel()}>
      <DialogContent>
        {industry && (
          <>
            <DialogTitle>Remove “{industry.name}”?</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove this industry? {goes ? `${plural(goes)} in it will be deleted.` : "It has no ideas that would be deleted."}{" "}
              {stays ? `${plural(stays)} you kept or sent to the Sharks will stay.` : ""} The obvious answer stays as the yardstick for novelty. You can add the industry back later.
            </DialogDescription>
            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <DialogClose asChild>
                <Button variant="secondary">Cancel</Button>
              </DialogClose>
              <Button variant="danger" onClick={() => onConfirm(industry)}>
                <Minus aria-hidden />
                Remove industry
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Add one industry: type a name (and optionally a line on it), or pick one the catalogue offers. */
export function AddIndustryDialog({ open, onOpenChange, shownIds, onAdd }: { open: boolean; onOpenChange: (open: boolean) => void; shownIds: readonly string[]; onAdd: (body: { name: string; description: string } | { catalogue: string }) => void }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const offered = INDUSTRIES.filter((x) => !shownIds.includes(x.id));
  const done = (body: Parameters<typeof onAdd>[0]) => {
    setName("");
    setDescription("");
    onOpenChange(false);
    onAdd(body);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>Add an industry</DialogTitle>
        <DialogDescription>Name a kind of AI-native device you want ideas for. Three ideas and the obvious answer are made for it.</DialogDescription>
        <form
          className="mt-5 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) done({ name, description });
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="add-industry-name">Industry</Label>
            <Input id="add-industry-name" autoFocus value={name} maxLength={CUSTOM_NAME_MAX} placeholder="For example: Elderly care" onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="add-industry-desc">One line on it (optional)</Label>
            <Input id="add-industry-desc" value={description} maxLength={CUSTOM_DESCRIPTION_MAX} placeholder="What devices in this industry do" onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="flex justify-end">
            <Button type="submit" variant="primary" disabled={!name.trim()}>
              <Plus aria-hidden />
              Add industry
            </Button>
          </div>
        </form>
        {offered.length > 0 && (
          <div className="mt-6 space-y-2 border-t border-line pt-4">
            <p className="text-sm text-mist">Or pick one from the list:</p>
            <ul className="flex flex-wrap gap-2">
              {offered.map((x) => (
                <li key={x.id}>
                  <button
                    type="button"
                    title={x.description}
                    onClick={() => done({ catalogue: x.id })}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line-strong bg-navy px-3 text-sm font-medium text-foam transition-colors duration-200 hover:bg-ocean"
                  >
                    <IndustryIcon name={x.icon} className="size-4" />
                    {x.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
