import {
  BookOpenCheck,
  ClipboardList,
  CircleQuestionMark,
  Download,
  FileUp,
  GraduationCap,
  ListChecks,
  MessagesSquare,
  Route,
  ScanSearch,
  Sparkles,
  Star,
  Users,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { HeroScene } from "@/components/landing/hero-scene";
import { HeroStill } from "@/components/landing/hero-still";
import { StarDemo } from "@/components/landing/star-demo";
import { Tilt } from "@/components/motion/tilt";
import { SiteHeader } from "@/components/site-chrome";
import { Badge } from "@/components/ui/badge";
import { BottomNav, type NavItem } from "@/components/ui/bottom-nav";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Disclosure } from "@/components/ui/disclosure";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const SECTIONS: NavItem[] = [
  { href: "#how", label: "How", Icon: Route },
  { href: "#demo", label: "Demo", Icon: Star },
  { href: "#faq", label: "FAQ", Icon: CircleQuestionMark },
  { href: "#install", label: "Install", Icon: Download },
];

const STEPS = [
  {
    Icon: FileUp,
    title: "Upload",
    text: "Add your syllabus and previous-year question papers, as PDFs or photos.",
  },
  {
    Icon: ScanSearch,
    title: "Analyze",
    text: "AI reads each question and suggests its syllabus topic. You check and correct the matches.",
  },
  {
    Icon: Star,
    title: "Star",
    text: "Tested code, not AI, counts how often each topic appears and gives it 1 to 5 stars.",
  },
  {
    Icon: BookOpenCheck,
    title: "Study",
    text: "Start with the topics that keep coming back, and tick them off day by day.",
  },
];

const ROLES = [
  {
    Icon: GraduationCap,
    title: "For students",
    points: [
      { Icon: Star, text: "See which topics appear most, and why." },
      {
        Icon: MessagesSquare,
        text: "Ask a tutor that answers from your own material.",
      },
      {
        Icon: ListChecks,
        text: "Build a study routine around your exam date.",
      },
    ],
  },
  {
    Icon: Users,
    title: "For teachers",
    points: [
      { Icon: ClipboardList, text: "Create and update a class syllabus." },
      {
        Icon: Sparkles,
        text: "Generate draft questions in the exact numbers you ask for, then review them.",
      },
      {
        Icon: Users,
        text: "Share the syllabus and mock exams through a join code.",
      },
    ],
  },
];

const FAQ = [
  {
    question: "Can I sign up now?",
    answer:
      "Yes. You can create a student or teacher account today. EasyPrep is a university project that is still being built, so star ratings for your own papers, chat and exams are not open yet. Students can already upload papers and a syllabus and check what was read from them. The star rating demo on this page works without an account.",
  },
  {
    question: "Do the stars predict my exam?",
    answer:
      "No. They show patterns in the past papers you add: how many papers include a topic, how many marks it carries and how recent it is. An exam can always ask something new.",
  },
  {
    question: "Does AI decide the ratings?",
    answer:
      "No. AI is used to read questions and suggest topics. The score comes from a fixed formula, so the same papers always give the same stars.",
  },
  {
    question: "Which languages does it support?",
    answer:
      "The interface is in English. Question papers, tutor chat and generated questions are designed for both English and Bangla.",
  },
  {
    question: "Who is it for, and what does it cost?",
    answer:
      "It is for university students and teachers aged 18 or over. It is free, with no ads or payments.",
  },
];

const INSTALL = [
  {
    title: "iPhone or iPad",
    steps: [
      "Open this page in Safari.",
      "Tap Share.",
      "Tap Add to Home Screen.",
    ],
  },
  {
    title: "Android",
    steps: [
      "Open this page in Chrome.",
      "Open the three-dot menu.",
      "Tap Add to Home screen.",
    ],
  },
  {
    title: "Computer",
    steps: [
      "Open this page in Chrome or Edge.",
      "Open the browser menu.",
      "Choose to install this page as an app.",
    ],
  },
];

function Section({
  id,
  title,
  intro,
  children,
}: {
  id: string;
  title: string;
  intro?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="py-12 md:py-20">
      <div className="mb-8 max-w-2xl">
        <h2 id={`${id}-title`} className="text-3xl font-bold md:text-4xl">
          {title}
        </h2>
        {intro && <p className="mt-3 text-muted">{intro}</p>}
      </div>
      {children}
    </section>
  );
}

export default function HomePage() {
  return (
    <>
      <a
        href="#main"
        className="sr-only z-50 rounded-control bg-primary px-4 py-3 font-semibold text-on-primary focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
      >
        Skip to content
      </a>
      <SiteHeader>
        <nav aria-label="Page sections" className="hidden md:block">
          <ul className="flex">
            {SECTIONS.map(({ href, label }) => (
              <li key={href}>
                <Button asChild variant="ghost">
                  <a href={href}>{label}</a>
                </Button>
              </li>
            ))}
          </ul>
        </nav>
        <Button asChild variant="ghost" className="px-3">
          <Link href="/login">Log in</Link>
        </Button>
      </SiteHeader>

      <main id="main" className="mx-auto w-full gutter max-w-6xl">
        <section className="grid items-center gap-8 py-10 md:min-h-[75vh] md:grid-cols-2 md:py-16">
          <div className="flex flex-col items-start gap-5">
            <h1 className="text-4xl leading-tight font-extrabold sm:text-5xl lg:text-6xl">
              See which topics your exam keeps asking
            </h1>
            <p className="text-xl text-muted">
              EasyPrep turns previous-year question papers into a study plan:
              every topic in your syllabus, rated from 1 to 5 stars.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild>
                <Link href="/signup">Create an account</Link>
              </Button>
              <Button asChild variant="glass">
                <a href="#demo">Try the star demo</a>
              </Button>
            </div>
            <p className="text-base text-muted">
              University project in progress. You can upload papers and try the
              demo today; ratings for your own papers are not open yet.
            </p>
          </div>
          <HeroScene>
            <HeroStill />
          </HeroScene>
        </section>

        <Section id="how" title="From old papers to a clear plan">
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(({ Icon, title, text }, index) => (
              <li key={title} className="rise">
                <Card className="flex h-full flex-col gap-3">
                  <Icon aria-hidden className="size-8 text-primary" />
                  <h3 className="text-xl font-semibold">
                    {index + 1}. {title}
                  </h3>
                  <p className="text-muted">{text}</p>
                </Card>
              </li>
            ))}
          </ol>
        </Section>

        <Section
          id="demo"
          title="Try the star rating"
          intro="Turn papers on and off and watch the stars change. Open a topic to see the questions behind its rating."
        >
          <StarDemo />
        </Section>

        <Section id="roles" title="Two sides of the same class">
          <div className="grid gap-4 md:grid-cols-2">
            {ROLES.map(({ Icon, title, points }) => (
              <div key={title} className="rise">
                <Tilt className="h-full">
                  <Card className="flex h-full flex-col gap-5">
                    <h3 className="flex items-center gap-3 text-2xl font-semibold">
                      <Icon aria-hidden className="size-8 text-accent" />
                      {title}
                    </h3>
                    <ul className="flex flex-col gap-4">
                      {points.map(({ Icon: PointIcon, text }) => (
                        <li key={text} className="flex gap-3">
                          <PointIcon
                            aria-hidden
                            className="mt-1 size-5 shrink-0 text-primary"
                          />
                          {text}
                        </li>
                      ))}
                    </ul>
                  </Card>
                </Tilt>
              </div>
            ))}
          </div>
        </Section>

        <Section id="faq" title="Questions and answers">
          <div className="flex max-w-3xl flex-col gap-3">
            {FAQ.map(({ question, answer }) => (
              <Disclosure
                key={question}
                summary={<h3 className="text-lg font-semibold">{question}</h3>}
              >
                <p className="text-muted">{answer}</p>
              </Disclosure>
            ))}
          </div>
        </Section>

        <Section
          id="install"
          title="Keep it on your home screen"
          intro="EasyPrep runs in the browser, so there is no app store. For now it needs an internet connection."
        >
          <div className="grid gap-4 md:grid-cols-3">
            {INSTALL.map(({ title, steps }) => (
              <Card key={title} className="rise">
                <h3 className="text-xl font-semibold">{title}</h3>
                <ol className="mt-3 flex list-decimal flex-col gap-2 pl-5 text-muted">
                  {steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </Card>
            ))}
          </div>
        </Section>
      </main>

      <footer className="mx-auto mt-8 flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 border-t border-line gutter pt-8 pb-28 text-base text-muted md:pb-10">
        <p>EasyPrep, a university project (Project 350).</p>
        <Badge>Free and non-commercial</Badge>
      </footer>

      <BottomNav items={SECTIONS} label="Page sections" />
    </>
  );
}
