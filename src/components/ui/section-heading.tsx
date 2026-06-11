import type { ReactNode } from "react";

export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <p className="text-base font-medium uppercase tracking-[0.18em] text-ink-faint">
          {eyebrow}
        </p>
        <h1 className="mt-4 max-w-4xl font-serif text-[40px] leading-tight text-ink">
          {title}
        </h1>
        <p className="mt-4 max-w-3xl text-lg leading-8 text-ink-soft">
          {description}
        </p>
      </div>
      {action}
    </div>
  );
}
