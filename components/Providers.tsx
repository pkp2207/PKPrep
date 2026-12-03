"use client";

import { ThemeProvider } from "next-themes";
import type { ReactNode } from "react";

export function Providers({
  children,
  nonce,
}: {
  children: ReactNode;
  /** Per-request CSP nonce, so the inline theme script is allowed. */
  nonce?: string;
}) {
  return (
    <ThemeProvider
      nonce={nonce}
      attribute="class"
      defaultTheme="dark"
      enableSystem
      disableTransitionOnChange
    >
      {children}
    </ThemeProvider>
  );
}
