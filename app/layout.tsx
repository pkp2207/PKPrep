import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { headers } from "next/headers";
import type { ReactNode } from "react";

import { Providers } from "@/components/Providers";
import { Toaster } from "@/components/ui/sonner";

import "./globals.css";

// Self-hosted (SIL Open Font License, see app/fonts/OFL.txt) so builds need no
// network access to Google Fonts.
const monaSans = localFont({
  src: "./fonts/mona-sans-latin-variable.woff2",
  variable: "--font-mona-sans",
  weight: "200 900",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "PKPrep",
    template: "%s · PKPrep",
  },
  description:
    "Practise job interviews with an AI voice interviewer and get scored, specific feedback.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafafc" },
    { media: "(prefers-color-scheme: dark)", color: "#0d0f1a" },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Set by proxy.ts for every page request; used for the theme script.
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    // next-themes sets the theme class before hydration.
    <html lang="en" className={monaSans.variable} suppressHydrationWarning>
      <body>
        <Providers nonce={nonce}>
          {children}
          <Toaster richColors closeButton />
        </Providers>
      </body>
    </html>
  );
}
