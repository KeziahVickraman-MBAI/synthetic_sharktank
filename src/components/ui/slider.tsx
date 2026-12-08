"use client";
// Radix slider. The value is shown by the caller, in mono. Pass aria-label or aria-labelledby:
// it is put on the thumb, which is the element a screen reader announces.
import * as React from "react";
import { Slider as SliderPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

export function Slider({ className, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledby, ...props }: React.ComponentProps<typeof SliderPrimitive.Root>) {
  const thumbs = Array.isArray(props.value) ? props.value : Array.isArray(props.defaultValue) ? props.defaultValue : [0];
  return (
    <SliderPrimitive.Root data-slot="slider" className={cn("relative flex h-11 w-full touch-none items-center select-none data-[disabled]:opacity-45", className)} {...props}>
      <SliderPrimitive.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-ocean">
        <SliderPrimitive.Range className="absolute h-full bg-foam" />
      </SliderPrimitive.Track>
      {thumbs.map((_, i) => (
        <SliderPrimitive.Thumb key={i} aria-label={ariaLabel} aria-labelledby={ariaLabelledby} className="block size-5 rounded-full border-2 border-foam bg-navy" />
      ))}
    </SliderPrimitive.Root>
  );
}
