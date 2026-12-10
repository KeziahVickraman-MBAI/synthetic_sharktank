// Button (DESIGN.md section 8). 44px tall, 8px radius. Primary is a solid near-black fill.
import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-[15px] font-medium whitespace-nowrap transition-colors duration-200 ease-out select-none disabled:cursor-not-allowed disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-foam text-navy hover:bg-foam/85 active:bg-foam/75",
        secondary: "border border-line-strong bg-navy text-foam hover:bg-ocean",
        ghost: "text-mist-hi hover:bg-ocean hover:text-foam",
        outline: "border border-line-strong text-foam hover:bg-ocean",
        danger: "border border-coral/60 text-coral hover:bg-coral-soft",
      },
      size: {
        md: "min-h-11 px-5",
        sm: "min-h-9 rounded-md px-3 text-sm",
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
