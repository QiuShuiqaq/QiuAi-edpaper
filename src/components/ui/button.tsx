import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  icon?: ReactNode;
  variant?: "primary" | "secondary" | "ghost";
};

export function Button({
  children,
  className,
  icon,
  variant = "primary",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-3 rounded-full px-5 py-3 text-base font-medium disabled:cursor-not-allowed disabled:opacity-55",
        variant === "primary" &&
          "bg-ink text-white hover:-translate-y-0.5 hover:bg-[#2d2823]",
        variant === "secondary" &&
          "border border-line bg-surface-strong text-ink hover:border-line-strong hover:bg-surface",
        variant === "ghost" &&
          "text-ink-soft hover:bg-surface-muted hover:text-ink",
        className,
      )}
      {...props}
    >
      {icon}
      {children}
    </button>
  );
}
