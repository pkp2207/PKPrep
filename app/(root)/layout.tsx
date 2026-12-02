import type { ReactNode } from "react";

import Navbar from "@/components/Navbar";
import { requireUser } from "@/lib/auth/session";

export default async function RootLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <Navbar userName={user.name} />
      <main id="main" className="page-shell flex flex-col gap-10 py-8 sm:py-10">
        {children}
      </main>
    </>
  );
}
