"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  createUserWithEmailAndPassword,
  inMemoryPersistence,
  setPersistence,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { LoaderCircle } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";

import FormField from "@/components/FormField";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { auth } from "@/firebase/client";
import { signIn } from "@/lib/actions/auth.action";
import type { FormType } from "@/lib/types";
import { authFormSchema, MIN_PASSWORD_LENGTH } from "@/lib/validation";

const FIREBASE_ERRORS: Record<string, string> = {
  "auth/invalid-credential": "Incorrect email or password.",
  "auth/user-not-found": "Incorrect email or password.",
  "auth/wrong-password": "Incorrect email or password.",
  "auth/email-already-in-use":
    "An account with this email already exists. Sign in instead.",
  "auth/weak-password": `Choose a stronger password (at least ${MIN_PASSWORD_LENGTH} characters).`,
  "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
  "auth/network-request-failed": "Network problem. Check your connection and try again.",
};

function errorMessage(error: unknown): string {
  const code = (error as { code?: string } | null)?.code ?? "";
  return FIREBASE_ERRORS[code] ?? "Something went wrong. Please try again.";
}

export default function AuthForm({ type }: { type: FormType }) {
  const router = useRouter();
  const isSignIn = type === "sign-in";

  const schema = authFormSchema(type);
  type Values = z.infer<typeof schema>;

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", email: "", password: "" },
  });

  const onSubmit = async ({ name, email, password }: Values) => {
    try {
      // The httpOnly session cookie is the session; do not also persist the
      // Firebase client login in the browser.
      await setPersistence(auth, inMemoryPersistence);

      const credential = isSignIn
        ? await signInWithEmailAndPassword(auth, email, password)
        : await createUserWithEmailAndPassword(auth, email, password);

      const idToken = await credential.user.getIdToken();
      const result = await signIn({ idToken, name: isSignIn ? undefined : name });

      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      toast.success(isSignIn ? "Welcome back." : "Account created. Welcome!");
      router.push("/");
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const submitting = form.formState.isSubmitting;

  return (
    <div className="surface w-full max-w-md p-8 sm:p-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <Image src="/logo-final.png" alt="" height={56} width={56} priority />
        <h1 className="text-2xl">
          {isSignIn ? "Sign in to PKPrep" : "Create your PKPrep account"}
        </h1>
        <p className="text-sm text-muted-foreground">
          Practise job interviews with an AI interviewer and get specific feedback.
        </p>
      </div>

      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="mt-8 space-y-5"
          noValidate
        >
          {!isSignIn && (
            <FormField
              control={form.control}
              name="name"
              label="Name"
              placeholder="Your name"
              autoComplete="name"
            />
          )}

          <FormField
            control={form.control}
            name="email"
            label="Email"
            placeholder="you@example.com"
            type="email"
            autoComplete="email"
          />

          <FormField
            control={form.control}
            name="password"
            label="Password"
            placeholder={
              isSignIn ? "Your password" : `At least ${MIN_PASSWORD_LENGTH} characters`
            }
            type="password"
            autoComplete={isSignIn ? "current-password" : "new-password"}
          />

          <Button type="submit" size="lg" className="w-full" disabled={submitting}>
            {submitting && <LoaderCircle className="animate-spin" aria-hidden />}
            {isSignIn ? "Sign in" : "Create account"}
          </Button>
        </form>
      </Form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {isSignIn ? "No account yet?" : "Already have an account?"}{" "}
        <Link
          href={isSignIn ? "/sign-up" : "/sign-in"}
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          {isSignIn ? "Sign up" : "Sign in"}
        </Link>
      </p>
    </div>
  );
}
