import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

type SurfaceProps = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
  tone?: "default" | "muted" | "strong";
};

export function Surface({
  children,
  className,
  tone = "default",
  ...props
}: SurfaceProps) {
  return (
    <div
      className={cn(
        "rounded-[32px] border p-6",
        tone === "default" && "border-line bg-surface shadow-[var(--shadow)]",
        tone === "muted" && "border-line bg-surface-muted",
        tone === "strong" && "border-line bg-surface-strong shadow-[var(--shadow)]",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
