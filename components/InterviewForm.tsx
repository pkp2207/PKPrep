"use client";

import { LoaderCircle, Sparkles } from "lucide-react";
import { useActionState, useId } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createInterviewAction } from "@/lib/actions/interview.action";
import type { InterviewFormField, InterviewFormState } from "@/lib/types";
import {
  EXPERIENCE_LEVELS,
  INTERVIEW_TYPES,
  MAX_JOB_DESCRIPTION_LENGTH,
  MAX_QUESTIONS,
  MIN_QUESTIONS,
} from "@/lib/validation";

const INITIAL_STATE: InterviewFormState = {};

export default function InterviewForm() {
  const [state, formAction, pending] = useActionState(
    createInterviewAction,
    INITIAL_STATE
  );
  const formId = useId();

  const id = (field: InterviewFormField) => `${formId}-${field}`;
  const errorId = (field: InterviewFormField) => `${formId}-${field}-error`;
  const value = (field: InterviewFormField, fallback = "") =>
    state.values?.[field] ?? fallback;

  /** Shared attributes that tie a control to its label and error message. */
  const control = (field: InterviewFormField) => ({
    id: id(field),
    name: field,
    "aria-invalid": state.fieldErrors?.[field] ? true : undefined,
    "aria-describedby": state.fieldErrors?.[field] ? errorId(field) : undefined,
  });

  const fieldError = (field: InterviewFormField) =>
    state.fieldErrors?.[field] ? (
      <p id={errorId(field)} className="text-sm text-destructive">
        {state.fieldErrors[field]}
      </p>
    ) : null;

  return (
    <form action={formAction} className="flex flex-col gap-6" noValidate>
      {state.error && (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm"
        >
          {state.error}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor={id("role")}>Role</Label>
        <Input
          {...control("role")}
          placeholder="Frontend developer"
          defaultValue={value("role")}
          maxLength={80}
          required
        />
        {fieldError("role")}
      </div>

      <div className="grid gap-6 sm:grid-cols-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor={id("level")}>Experience level</Label>
          <select
            {...control("level")}
            className="field"
            defaultValue={value("level", "Junior")}
          >
            {EXPERIENCE_LEVELS.map((level) => (
              <option key={level}>{level}</option>
            ))}
          </select>
          {fieldError("level")}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor={id("type")}>Focus</Label>
          <select
            {...control("type")}
            className="field"
            defaultValue={value("type", "Mixed")}
          >
            {INTERVIEW_TYPES.map((type) => (
              <option key={type}>{type}</option>
            ))}
          </select>
          {fieldError("type")}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor={id("amount")}>Questions</Label>
          <Input
            {...control("amount")}
            type="number"
            inputMode="numeric"
            min={MIN_QUESTIONS}
            max={MAX_QUESTIONS}
            defaultValue={value("amount", "5")}
            required
          />
          {fieldError("amount")}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor={id("techstack")}>Tech stack</Label>
        <Input
          {...control("techstack")}
          placeholder="React, TypeScript, Node.js"
          defaultValue={value("techstack")}
          required
        />
        <p className="text-sm text-muted-foreground">Separate technologies with commas.</p>
        {fieldError("techstack")}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor={id("jobDescription")}>
          Job description <span className="text-muted-foreground">(optional)</span>
        </Label>
        <textarea
          {...control("jobDescription")}
          className="field min-h-32"
          placeholder="Paste the job posting to get questions tailored to it."
          defaultValue={value("jobDescription")}
          maxLength={MAX_JOB_DESCRIPTION_LENGTH}
        />
        {fieldError("jobDescription")}
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? (
            <LoaderCircle className="animate-spin" aria-hidden />
          ) : (
            <Sparkles aria-hidden />
          )}
          {pending ? "Writing your questions…" : "Generate interview"}
        </Button>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {pending ? "This usually takes a few seconds." : ""}
        </p>
      </div>
    </form>
  );
}
