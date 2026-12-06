"use client";
// Radix slider restyled for the Deep Tank. The value is shown by the caller, in mono.
import * as React from "react";
import { Slider as SliderPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

export function Slider({ className, ...props }: React.ComponentProps<typeof SliderPrimitive.Root>) {
  const thumbs = Array.isArray(props.value) ? props.value : Array.isArray(props.defaultValue) ? props.defaultValue : [0];
  return (
    <SliderPrimitive.Root data-slot="slider" className={cn("relative flex h-11 w-full touch-none items-center select-none data-[disabled]:opacity-45", className)} {...props}>
      <SliderPrimitive.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-ocean">
        <SliderPrimitive.Range className="absolute h-full bg-cyan/80" />
      </SliderPrimitive.Track>
      {thumbs.map((_, i) => (
        <SliderPrimitive.Thumb key={i} className="block size-5 rounded-full border-2 border-cyan bg-abyss transition-transform duration-200 hover:scale-110" />
      ))}
    </SliderPrimitive.Root>
  );
}
