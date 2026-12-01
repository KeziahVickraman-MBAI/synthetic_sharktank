import StartSession from "@/components/StartSession";
import RubricPanel from "@/components/Rubric";

export default function ScorePage() {
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <div className="kicker">Score an idea</div>
        <h1 className="display text-5xl mt-1">Any idea. Same Sharks. Same rubric.</h1>
        <p className="text-sm text-muted mt-2">
          Enter up to three ideas from any source (written by people alone, or by plain ChatGPT) and run them through the same Shark Panel
          and DVF rubric as our tool, so all three test conditions are judged on identical criteria.
        </p>
      </div>
      <StartSession kind="score" initial="human_only" />
      <RubricPanel defaultOpen />
    </div>
  );
}
