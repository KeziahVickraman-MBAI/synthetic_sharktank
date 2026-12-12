import { ArrowUpRight, BookOpen } from "lucide-react";

export default function ResourceGuide() {
  return <footer id="resource-and-model-training" className="mt-auto border-t border-line print:hidden">
    <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-6 py-6 lg:px-8">
      <div className="flex items-center gap-3"><BookOpen size={18} className="text-mist" aria-hidden="true" /><div>
        <p className="text-sm font-medium text-foam">Resource and model training</p>
        <p className="mt-1 text-xs text-mist">The report behind the models, scores and Shark personas.</p>
      </div></div>
      <a href="/resources" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line px-4 py-2 text-sm hover:bg-ocean focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">Open report <ArrowUpRight size={16} aria-hidden="true" /><span className="sr-only"> in a new tab</span></a>
    </div>
    <div className="border-t border-line">
      <p className="mx-auto max-w-[1200px] px-6 py-5 text-xs text-mist lg:px-8">
        MGMT6114 group project. The Sharks are simulated; their verdicts are a starting point for testing, not proof of a market.
      </p>
    </div>
  </footer>;
}
