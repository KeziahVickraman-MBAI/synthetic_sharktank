// Button (DESIGN.md section 8). 44px tall, 12px radius, never glows.
import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-xl text-[15px] font-semibold whitespace-nowrap transition-colors duration-200 ease-out select-none disabled:cursor-not-allowed disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-cyan text-abyss hover:bg-[#7af6ea] active:bg-[#2fd9c8]",
        secondary: "border border-line bg-ocean text-foam hover:border-line-strong hover:bg-ocean-hi",
        ghost: "text-mist-hi hover:bg-ocean/60 hover:text-foam",
        outline: "border border-line-strong text-foam hover:border-cyan/60 hover:bg-cyan-soft",
        danger: "border border-coral/60 text-coral hover:bg-coral-soft",
      },
      size: {
        md: "min-h-11 px-5",
        sm: "min-h-9 rounded-lg px-3 text-sm font-medium",
        lg: "min-h-13 px-7 text-base",
        icon: "size-11",
      },
    },
    defaultVariants: { variant: "secondary", size: "md" },
  },
);

export interface ButtonProps extends React.ComponentProps<"button">, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

function Button({ className, variant, size, asChild = false, type, ...props }: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";
  return <Comp data-slot="button" type={asChild ? undefined : (type ?? "button")} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export { Button, buttonVariants };
