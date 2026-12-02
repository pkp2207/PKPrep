"use client";

import { LoaderCircle, Mic, MicOff, Phone, PhoneOff, RotateCcw } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { interviewer } from "@/constants";
import { createFeedbackAction } from "@/lib/actions/feedback.action";
import type { TranscriptMessage } from "@/lib/types";
import { cn } from "@/lib/utils";
import { getVapi, isVapiConfigured } from "@/lib/vapi.sdk";

type CallStatus = "idle" | "connecting" | "active" | "finishing";

interface AgentProps {
  /** `interview` runs the questions; `setup` collects details for a new interview. */
  mode: "interview" | "setup";
  userName: string;
  userId: string;
  interviewId?: string;
  questions?: string[];
}

const STATUS_TEXT: Record<CallStatus, string> = {
  idle: "Ready when you are",
  connecting: "Connecting…",
  active: "Interview in progress",
  finishing: "Assessing your answers…",
};

function isFinalTranscript(message: unknown): message is {
  role: TranscriptMessage["role"];
  transcript: string;
} {
  if (typeof message !== "object" || message === null) return false;
  const candidate = message as Record<string, unknown>;
  return (
    candidate.type === "transcript" &&
    candidate.transcriptType === "final" &&
    typeof candidate.transcript === "string" &&
    (candidate.role === "user" ||
      candidate.role === "assistant" ||
      candidate.role === "system")
  );
}

const formatElapsed = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export default function Agent({
  mode,
  userName,
  userId,
  interviewId,
  questions,
}: AgentProps) {
  const router = useRouter();

  const [status, setStatus] = useState<CallStatus>("idle");
  const [messages, setMessages] = useState<TranscriptMessage[]>([]);
  const [assistantSpeaking, setAssistantSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [feedbackFailed, setFeedbackFailed] = useState(false);

  // Event handlers read the latest values through refs so the Vapi listeners
  // are registered once.
  const messagesRef = useRef<TranscriptMessage[]>([]);
  const statusRef = useRef<CallStatus>("idle");
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  const updateStatus = useCallback((next: CallStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const requestFeedback = useCallback(async () => {
    if (!interviewId) return;

    updateStatus("finishing");
    setFeedbackFailed(false);

    const result = await createFeedbackAction({
      interviewId,
      transcript: messagesRef.current,
    });

    if (result.ok) {
      router.push(`/interview/${interviewId}/feedback?attempt=${result.data.feedbackId}`);
      return;
    }

    toast.error(result.error);
    setFeedbackFailed(true);
    updateStatus("idle");
  }, [interviewId, router, updateStatus]);

  const handleCallEnded = useCallback(() => {
    // `call-end` can fire after an error already reset the UI.
    if (statusRef.current !== "active" && statusRef.current !== "connecting") return;

    setAssistantSpeaking(false);
    setMuted(false);

    if (mode === "setup") {
      updateStatus("idle");
      toast.success("Your interview is being prepared. It will appear on the dashboard.");
      router.push("/");
      router.refresh();
      return;
    }

    if (messagesRef.current.some((message) => message.role === "user")) {
      void requestFeedback();
    } else {
      updateStatus("idle");
      toast.info("The call ended before any answers were recorded.");
    }
  }, [mode, requestFeedback, router, updateStatus]);

  useEffect(() => {
    const vapi = getVapi();
    if (!vapi) return;

    const onCallStart = () => updateStatus("active");
    const onMessage = (message: unknown) => {
      if (!isFinalTranscript(message)) return;
      const entry = { role: message.role, content: message.transcript };
      messagesRef.current = [...messagesRef.current, entry];
      setMessages(messagesRef.current);
    };
    const onSpeechStart = () => setAssistantSpeaking(true);
    const onSpeechEnd = () => setAssistantSpeaking(false);
    const onError = () => {
      if (statusRef.current === "connecting") {
        updateStatus("idle");
        toast.error(
          "Could not start the call. Check that microphone access is allowed and try again."
        );
      }
    };

    vapi.on("call-start", onCallStart);
    vapi.on("call-end", handleCallEnded);
    vapi.on("message", onMessage);
    vapi.on("speech-start", onSpeechStart);
    vapi.on("speech-end", onSpeechEnd);
    vapi.on("error", onError);
    vapi.on("call-start-failed", onError);

    return () => {
      vapi.off("call-start", onCallStart);
      vapi.off("call-end", handleCallEnded);
      vapi.off("message", onMessage);
      vapi.off("speech-start", onSpeechStart);
      vapi.off("speech-end", onSpeechEnd);
      vapi.off("error", onError);
      vapi.off("call-start-failed", onError);
    };
  }, [handleCallEnded, updateStatus]);

  // Hang up if the user navigates away mid-call.
  useEffect(() => {
    return () => {
      if (statusRef.current === "active" || statusRef.current === "connecting") {
        statusRef.current = "idle";
        void getVapi()?.stop();
      }
    };
  }, []);

  useEffect(() => {
    if (status !== "active") return;
    const startedAt = Date.now();
    const timer = setInterval(
      () => setElapsed(Math.floor((Date.now() - startedAt) / 1000)),
      1000
    );
    return () => clearInterval(timer);
  }, [status]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages]);

  const startCall = async () => {
    const vapi = getVapi();
    if (!vapi) {
      toast.error("Voice interviews are not configured for this deployment.");
      return;
    }

    messagesRef.current = [];
    setMessages([]);
    setElapsed(0);
    setFeedbackFailed(false);
    updateStatus("connecting");

    try {
      let call;
      if (mode === "setup") {
        const overrides = { variableValues: { username: userName, userid: userId } };
        const assistantId = process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID;
        call = assistantId
          ? await vapi.start(assistantId, overrides)
          : await vapi.start(
              undefined,
              undefined,
              undefined,
              process.env.NEXT_PUBLIC_VAPI_WORKFLOW_ID,
              overrides
            );
      } else {
        const formattedQuestions = (questions ?? [])
          .map((question) => `- ${question}`)
          .join("\n");
        call = await vapi.start(interviewer, {
          variableValues: { questions: formattedQuestions },
        });
      }

      if (!call && statusRef.current === "connecting") {
        updateStatus("idle");
        toast.error("Could not start the call. Please try again.");
      }
    } catch {
      updateStatus("idle");
      toast.error("Could not start the call. Please try again.");
    }
  };

  const endCall = () => {
    void getVapi()?.stop();
    handleCallEnded();
  };

  const toggleMute = () => {
    const vapi = getVapi();
    if (!vapi) return;
    vapi.setMuted(!muted);
    setMuted(!muted);
  };

  if (!isVapiConfigured) {
    return (
      <div className="surface p-6 text-sm text-muted-foreground" role="status">
        Voice interviews are not configured for this deployment. Set{" "}
        <code>NEXT_PUBLIC_VAPI_WEB_TOKEN</code> to enable them.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="surface flex flex-col items-center gap-4 p-8">
          <div className="relative flex size-24 items-center justify-center rounded-full bg-primary/15">
            {assistantSpeaking && (
              <span
                className="absolute inset-0 animate-ping rounded-full bg-primary/30"
                aria-hidden
              />
            )}
            <Image
              src="/ai-avatar.png"
              alt=""
              width={56}
              height={48}
              className="relative object-cover"
            />
          </div>
          <div className="text-center">
            <h3>AI interviewer</h3>
            <p className="text-sm text-muted-foreground">
              {assistantSpeaking ? "Speaking…" : status === "active" ? "Listening" : " "}
            </p>
          </div>
        </div>

        <div className="surface flex flex-col items-center gap-4 p-8">
          <Image
            src="/user-avatar.png"
            alt=""
            width={96}
            height={96}
            className="size-24 rounded-full object-cover"
          />
          <div className="text-center">
            <h3>{userName || "You"}</h3>
            <p className="text-sm text-muted-foreground">
              {status === "active" ? (muted ? "Muted" : "Microphone on") : " "}
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center gap-3">
        <p className="text-sm text-muted-foreground" role="status">
          {STATUS_TEXT[status]}
          {status === "active" && (
            <span className="tabular-nums"> · {formatElapsed(elapsed)}</span>
          )}
        </p>

        <div className="flex flex-wrap justify-center gap-3">
          {status === "idle" && (
            <Button size="lg" onClick={startCall}>
              <Phone aria-hidden />
              {mode === "setup" ? "Start voice setup" : "Start interview"}
            </Button>
          )}

          {status === "idle" && feedbackFailed && (
            <Button size="lg" variant="outline" onClick={() => void requestFeedback()}>
              <RotateCcw aria-hidden />
              Retry feedback
            </Button>
          )}

          {status === "connecting" && (
            <Button size="lg" disabled>
              <LoaderCircle className="animate-spin" aria-hidden />
              Connecting…
            </Button>
          )}

          {status === "active" && (
            <>
              <Button size="lg" variant="outline" onClick={toggleMute} aria-pressed={muted}>
                {muted ? <MicOff aria-hidden /> : <Mic aria-hidden />}
                {muted ? "Unmute" : "Mute"}
              </Button>
              <Button size="lg" variant="destructive" onClick={endCall}>
                <PhoneOff aria-hidden />
                {mode === "setup" ? "End call" : "End interview"}
              </Button>
            </>
          )}

          {status === "finishing" && (
            <Button size="lg" disabled>
              <LoaderCircle className="animate-spin" aria-hidden />
              Generating feedback…
            </Button>
          )}
        </div>
      </div>

      {messages.length > 0 && (
        <section aria-labelledby="transcript-heading" className="surface p-5">
          <h3 id="transcript-heading">Live transcript</h3>
          <div
            className="mt-3 flex max-h-72 flex-col gap-3 overflow-y-auto pr-1"
            role="log"
            aria-live="polite"
            tabIndex={0}
          >
            {messages.map((message, index) => (
              <p
                key={index}
                className={cn(
                  "max-w-[85%] rounded-lg px-3 py-2 text-sm",
                  message.role === "user"
                    ? "self-end bg-primary text-primary-foreground"
                    : "self-start bg-secondary text-secondary-foreground"
                )}
              >
                <span className="sr-only">
                  {message.role === "user" ? "You: " : "Interviewer: "}
                </span>
                {message.content}
              </p>
            ))}
            <div ref={transcriptEndRef} />
          </div>
        </section>
      )}
    </div>
  );
}
