import { Suspense } from "react";
import StartSession from "@/components/StartSession";
import RubricPanel from "@/components/Rubric";

export default function ScorePage() {
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <div className="label">Score an idea</div>
        <h1 className="heading text-[2rem] sm:text-[40px] mt-1">Any idea. Same Sharks. Same rubric.</h1>
        <p className="text-sm text-slate mt-2">
          Enter up to three ideas from any source (written by people alone, or by plain ChatGPT) and run them through the same Shark Panel
          and DVF rubric as our tool, so all three test conditions are judged on identical criteria.
        </p>
      </div>
      <Suspense fallback={<div className="min-h-11" />}>
        <StartSession kind="score" initial="human_only" />
      </Suspense>
      <RubricPanel defaultOpen />
    </div>
  );
}
