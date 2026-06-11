import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Qiu Academic Writing Workspace",
  description:
    "AI-native academic writing workspace with evidence-first research, traceable citations, and focused writing.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full bg-canvas text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
