"use client";

import { useEffect } from "react";

import { Button } from "@/components/ui/button";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="surface mx-auto flex max-w-lg flex-col items-center gap-4 p-10 text-center">
      <h1 className="text-2xl">Something went wrong</h1>
      <p className="text-muted-foreground">
        The page could not be loaded. Your interviews and feedback are safe.
      </p>
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
