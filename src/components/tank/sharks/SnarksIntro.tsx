"use client";
// The first time the Sharks are brought in, Snarks interrupts: "Hold on. Someone else is here."
// Parks, Bucks and Sparks are expected; the Contrarian is the surprise, so he gets his own entrance
// before the judging starts. Judging begins only on "Continue with the contrarian view"; closing
// the dialog starts nothing. Shown once per session (remembered in this browser).
// Motion (DESIGN.md section 6): the fin rises, then the card text follows, 400ms in all, ease-out, once.
import { motion, useReducedMotion } from "motion/react";
import { tankShark } from "../../../../config/tank/sharks";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { EASE } from "@/components/ui/motion";
import { SharkPortrait } from "@/components/tank/SharkPortrait";

const key = (sessionId: string) => `tank:${sessionId}:snarks-met`;

/** True once the person has met Snarks in this session (in this browser). */
export function metSnarks(sessionId: string): boolean {
  try {
    return window.localStorage.getItem(key(sessionId)) === "1";
  } catch {
    return false;
  }
}

function rememberMet(sessionId: string) {
  try {
    window.localStorage.setItem(key(sessionId), "1");
  } catch {
    // Storage off (private mode): he will introduce himself again next time, which is harmless.
  }
}

export default function SnarksIntro({ sessionId, open, onOpenChange, onContinue }: { sessionId: string; open: boolean; onOpenChange: (v: boolean) => void; onContinue: () => void }) {
  const still = useReducedMotion();
  const snarks = tankShark("snarks");
  const rise = (delay: number) => (still ? {} : { initial: { y: 24, opacity: 0 }, animate: { y: 0, opacity: 1 }, transition: { duration: 0.25, delay, ease: EASE } });
  const go = () => {
    rememberMet(sessionId);
    onOpenChange(false);
    onContinue();
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-coral">
        <div className="dt-shark-host flex flex-col items-start gap-5">
          <motion.div {...rise(0)}>
            <SharkPortrait id="snarks" size={96} />
          </motion.div>
          <motion.div className="space-y-3" {...rise(0.15)}>
            <p className="text-sm font-medium tracking-wide text-coral uppercase">Hold on. Someone else is here.</p>
            <DialogTitle className="pr-0 text-2xl">
              {snarks.name}, the {snarks.role}
            </DialogTitle>
            <DialogDescription asChild>
              <div className="space-y-3 text-foam">
                <p>“The other three want to like your idea. I don’t. I’m here to be unimpressed.”</p>
                <p className="text-mist-hi">
                  He checks whether the device really does what the pitch says, and takes points off anything that is one more of the same. Expect lower scores from him, and the hardest question of the panel.
                </p>
              </div>
            </DialogDescription>
          </motion.div>
          <motion.div className="flex w-full flex-wrap items-center gap-3 pt-1" {...rise(0.25)}>
            <Button variant="primary" size="lg" onClick={go} autoFocus>
              Continue with the contrarian view
            </Button>
            <span className="text-sm text-mist">I’m here to have my thinking challenged.</span>
          </motion.div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
