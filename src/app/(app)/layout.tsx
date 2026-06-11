import { Suspense, type ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";

export default function ProductLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
    <AppShell>{children}</AppShell>
  </Suspense>;
}
