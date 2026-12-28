import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "motion-ui inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-control px-5 py-2 text-base font-semibold active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60 [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "glow bg-primary text-on-primary hover:-translate-y-0.5",
        glass: "glass text-text hover:-translate-y-0.5",
        ghost: "text-text underline-offset-4 hover:underline",
        danger: "border border-danger text-danger hover:-translate-y-0.5",
      },
      size: { default: "", icon: "p-0" },
    },
    defaultVariants: { variant: "primary", size: "default" },
  },
);

export function Button({
  className,
  variant,
  size,
  asChild = false,
  type,
  ...props
}: ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Component = asChild ? Slot.Root : "button";
  return (
    <Component
      type={asChild ? type : (type ?? "button")}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
