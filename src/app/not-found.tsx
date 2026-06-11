import Link from "next/link";

export const dynamic = "force-dynamic";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-6">
      <div className="max-w-[720px] text-center">
        <p className="text-[16px] uppercase tracking-[0.12em] text-ink-faint">
          Not Found
        </p>
        <h1 className="mt-5 text-[56px] font-serif leading-[1.06] tracking-[-0.04em] text-ink">
          This page does not exist
        </h1>
        <p className="mt-5 text-[18px] leading-8 text-ink-soft">
          Return to the research launcher to continue with your topic,
          outline, and writing flow.
        </p>
        <div className="mt-8 flex justify-center">
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-full bg-ink px-5 py-3 text-base font-medium text-white transition-transform hover:-translate-y-0.5 hover:bg-[#2d2823]"
          >
            Back to launcher
          </Link>
        </div>
      </div>
    </div>
  );
}
