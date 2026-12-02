import type { Metadata } from "next";

export const metadata: Metadata = { title: "About" };

const STEPS = [
  {
    title: "Describe the job",
    body: "Pick a role, level and tech stack, or paste a job posting. PKPrep writes questions tailored to it.",
  },
  {
    title: "Answer out loud",
    body: "A voice interviewer asks the questions, listens, and follows up, like a real screening call.",
  },
  {
    title: "Get specific feedback",
    body: "Your answers are scored across five skills, with strengths, gaps and a full transcript to review.",
  },
  {
    title: "Track your progress",
    body: "Retake interviews and watch your scores change across attempts on the dashboard.",
  },
];

const STACK = [
  ["Next.js", "App Router, server components and server actions"],
  ["Firebase", "Authentication and Firestore, accessed only from the server"],
  ["Vapi", "Real-time voice conversations"],
  ["Google Gemini", "Question writing and interview assessment"],
  ["Tailwind CSS", "Responsive light and dark interface"],
];

export default function AboutPage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-10">
      <header className="flex flex-col gap-3">
        <h1>About PKPrep</h1>
        <p className="text-lg text-muted-foreground">
          PKPrep is a practice room for job interviews. It turns a job description
          into a spoken mock interview and tells you, honestly, how it went.
        </p>
      </header>

      <section aria-labelledby="how-heading" className="flex flex-col gap-4">
        <h2 id="how-heading">How it works</h2>
        <ol className="grid gap-4 sm:grid-cols-2">
          {STEPS.map((step, index) => (
            <li key={step.title} className="surface flex flex-col gap-2 p-5">
              <span className="eyebrow">Step {index + 1}</span>
              <h3>{step.title}</h3>
              <p className="text-sm text-muted-foreground">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="stack-heading" className="flex flex-col gap-4">
        <h2 id="stack-heading">Built with</h2>
        <dl className="surface divide-y">
          {STACK.map(([name, description]) => (
            <div key={name} className="flex flex-col gap-1 p-4 sm:flex-row sm:gap-6">
              <dt className="font-medium sm:w-40 sm:shrink-0">{name}</dt>
              <dd className="text-sm text-muted-foreground">{description}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
