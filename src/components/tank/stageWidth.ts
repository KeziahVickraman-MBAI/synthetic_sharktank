// Keep reading stages compact, with a little more room for the prototype viewer.
export const stageWidth = (segment: string | null | undefined) =>
  segment === "studio" ? "max-w-[1400px]" : "max-w-[1200px]";
