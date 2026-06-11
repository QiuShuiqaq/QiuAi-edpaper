"use client";

import { useState } from "react";

export function useAppShellState() {
  const [isNavOpen, setIsNavOpen] = useState(false);

  return {
    isNavOpen,
    closeNav: () => setIsNavOpen(false),
    toggleNav: () => setIsNavOpen((open) => !open),
  };
}
