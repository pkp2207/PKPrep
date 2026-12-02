import Link from "next/link";

import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4">
      <div className="surface flex max-w-lg flex-col items-center gap-4 p-10 text-center">
        <p className="eyebrow">404</p>
        <h1 className="text-2xl">Page not found</h1>
        <p className="text-muted-foreground">
          That interview or page does not exist, or it was removed.
        </p>
        <Button asChild>
          <Link href="/">Back to dashboard</Link>
        </Button>
      </div>
    </main>
  );
}
