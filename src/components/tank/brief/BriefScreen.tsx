"use client";
// Stage 1: a guided walk through five questions, a read-back, then the structured brief (JSON).
// Answers autosave as they are typed; nothing moves on until they are saved.
import EntrepreneurCard from "./EntrepreneurCard";
import { useCallback, useEffect, useRef, useState } from "react";
import { MotionConfig } from "motion/react";
import { BRIEF_QUESTIONS } from "../../../../config/tank/questions";
import { playLocked } from "@/lib/tank/playDeck";
import { EMPTY_PROFILE, type BriefAnswers, type ProfileAnswers } from "@/lib/tank/types";
import { StageHeader, StageNext } from "@/components/tank/StageHeader";
import { useTank } from "@/components/tank/TankProvider";
import AnswersReview from "./AnswersReview";
import ProfileWalk, { profileCount } from "./ProfileWalk";
import QuestionWalk, { answered, type SaveState } from "./QuestionWalk";
import StructuredBrief from "./StructuredBrief";

type View = "questions" | "review" | "profile" | "brief";
const firstOpen = (a: BriefAnswers) => BRIEF_QUESTIONS.findIndex((q) => !answered(a[q.id]));

export default function BriefScreen() {
  const { session, act, busy } = useTank();
  const locked = playLocked(session);

  const [draft, setDraft] = useState<BriefAnswers>(() => ({ ...session.answers }));
  const [view, setView] = useState<View>(() => (session.brief ? "brief" : firstOpen(session.answers) === -1 ? "review" : "questions"));
  const [profile, setProfile] = useState<ProfileAnswers>(() => ({ ...EMPTY_PROFILE, ...session.profile }));
  const [section, setSection] = useState(0);
  const [step, setStep] = useState(() => Math.max(0, firstOpen(session.answers)));
  const [editingOne, setEditingOne] = useState(false);
  const [save, setSave] = useState<SaveState>({ state: "idle" });
  const [error, setError] = useState<{ at: "example" | "build"; message: string } | null>(null);

  // Autosave: 600 ms after the last keystroke, and always before moving on.
  const unsaved = useRef<BriefAnswers | null>(null);
  const unsavedProfile = useRef<ProfileAnswers | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flush = useCallback(async (): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const answers = unsaved.current;
    const prof = unsavedProfile.current;
    if (!answers && !prof) return true;
    unsaved.current = null;
    unsavedProfile.current = null;
    setSave({ state: "saving" });
    try {
      if (answers) await act("set_answers", { answers }, { quiet: true });
      if (prof) await act("set_profile", { profile: prof }, { quiet: true, key: "set_profile" });
      setSave({ state: "saved" });
      return true;
    } catch (e) {
      unsaved.current ??= answers;
      unsavedProfile.current ??= prof;
      setSave({ state: "error", message: (e as Error).message });
      return false;
    }
  }, [act]);
  useEffect(
    () => () => {
      void flush(); // leaving the screen mid-sentence still saves
    },
    [flush],
  );

  const change = (value: string) => {
    const next = { ...draft, [BRIEF_QUESTIONS[step].id]: value };
    setDraft(next);
    unsaved.current = next;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 600);
  };
  const changeProfile = (id: keyof ProfileAnswers, value: string) => {
    const next = { ...profile, [id]: value };
    setProfile(next);
    unsavedProfile.current = next;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 600);
  };
  const goSection = async (to: number) => {
    await flush();
    setSection(to);
  };
  const goTo = async (to: number) => {
    await flush();
    setStep(to);
  };
  const next = async () => {
    if (!(await flush())) return;
    if (editingOne || step === BRIEF_QUESTIONS.length - 1) {
      setEditingOne(false);
      setView("review");
    } else setStep(step + 1);
  };
  const loadExample = async () => {
    setError(null);
    if (timer.current) clearTimeout(timer.current);
    unsaved.current = null;
    unsavedProfile.current = null;
    try {
      const s = await act("load_example", {}, { quiet: true });
      setDraft({ ...s.answers });
      setProfile({ ...EMPTY_PROFILE, ...s.profile });
      setSave({ state: "idle" });
      setView((v) => (v === "profile" ? v : "review"));
    } catch (e) {
      setError({ at: "example", message: (e as Error).message });
    }
  };
  const build = async () => {
    setError(null);
    if (!(await flush())) return setError({ at: "build", message: "Your answers could not be saved. Check the connection and try again." });
    try {
      await act("confirm_brief", {}, { quiet: true });
      setView("brief");
    } catch (e) {
      setError({ at: "build", message: (e as Error).message });
    }
  };

  const shown: View = locked && session.brief ? "brief" : view === "brief" && !session.brief ? "review" : view;

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-6">
        <StageHeader stage="brief" />
        {session.example && <EntrepreneurCard />}
        {shown === "questions" && (
          <QuestionWalk
            step={step}
            draft={draft}
            save={save}
            editingOne={editingOne}
            exampleBusy={busy("load_example")}
            exampleError={error?.at === "example" ? error.message : null}
            onChange={change}
            onStep={goTo}
            onNext={next}
            onExample={loadExample}
          />
        )}
        {shown === "review" && (
          <AnswersReview
            draft={draft}
            rebuilding={!!session.brief}
            busy={busy("confirm_brief")}
            error={error?.at === "build" ? error.message : null}
            onChange={(i) => {
              setStep(i);
              setEditingOne(firstOpen(draft) === -1);
              setView("questions");
            }}
            profileCount={profileCount(profile)}
            exampleBusy={busy("load_example")}
            exampleError={error?.at === "example" ? error.message : null}
            onExample={loadExample}
            onProfile={async () => {
              if (await flush()) setView("profile");
            }}
            onBuild={build}
            onCancel={() => setView("brief")}
          />
        )}
        {shown === "profile" && (
          <ProfileWalk
            section={section}
            draft={profile}
            save={save}
            rebuilding={!!session.brief}
            busy={busy("confirm_brief")}
            error={error?.at === "build" ? error.message : null}
            exampleBusy={busy("load_example")}
            exampleError={error?.at === "example" ? error.message : null}
            onExample={loadExample}
            onChange={changeProfile}
            onSection={goSection}
            onBack={() => setView("review")}
            onBuild={build}
          />
        )}
        {shown === "brief" && session.brief && (
          <StructuredBrief
            brief={session.brief}
            locked={locked}
            onEditAnswers={() => {
              setError(null);
              setView("review");
            }}
          />
        )}
        {shown === "brief" && <StageNext from="brief" />}
      </div>
    </MotionConfig>
  );
}
