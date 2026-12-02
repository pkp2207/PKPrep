"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { archiveInterviewAction } from "@/lib/actions/interview.action";

export function RemoveInterviewButton({
  interviewId,
  role,
}: {
  interviewId: string;
  role: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const remove = () => {
    if (!window.confirm(`Remove the ${role} interview from your dashboard?`)) return;

    startTransition(async () => {
      const result = await archiveInterviewAction(interviewId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Interview removed.");
      router.refresh();
    });
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      disabled={pending}
      onClick={remove}
      aria-label={`Remove ${role} interview`}
      className="text-muted-foreground"
    >
      <Trash2 aria-hidden />
    </Button>
  );
}
