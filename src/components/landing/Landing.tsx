import { useEffect, type ReactNode } from "react";
import { ChevronDown, Moon, Sun } from "lucide-react";

import type { HabitColor } from "@/db/database.type";
import { HABIT_COLOR_CONFIG } from "@/constants/colors";
import { REPO_URL } from "@/constants/landing";
import { getCellBackground } from "@/lib/heatmap";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/Container";
import { useTheme } from "@/contexts/ThemeContext";
import { YearGrid } from "@/components/landing/YearGrid";
import "./landing.css";

function Github({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 22v-3.5c-4 1.5-4-2-6-2.5M15 22v-4c0-1-.1-1.6-.6-2.1 3.3-.4 6.6-1.6 6.6-7a5 5 0 0 0-1.4-3.5c.2-.9.2-2-.2-3.4-1.9 0-3.7 1.1-4.2 1.5a12 12 0 0 0-6.4 0C8.3 3.1 6.5 2 4.6 2c-.4 1.4-.4 2.5-.2 3.4A5 5 0 0 0 3 9c0 5.3 3.3 6.5 6.6 6.9-.5.5-.6 1.2-.6 2.1v4" />
    </svg>
  );
}

type LandingProps = {
  onStart: () => void;
};

export default function Landing({ onStart }: LandingProps) {
  const { theme, setTheme } = useTheme();
  // Arriving from the app's wordmark should land at the top of the page.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-dvh">
      {/* Mirrors the app header exactly, so the wordmark does not move when you enter. */}
      <Container>
        <header className="mt-6 flex flex-wrap items-center justify-between gap-3 md:mt-12 md:gap-6">
          <div className="flex items-center gap-2 text-lg font-semibold tracking-tight md:text-xl">
            <span className="font-mono lowercase text-foreground">habits</span>
          </div>
          <div className="flex items-center gap-2">
            <label className="relative grid size-9 place-items-center rounded-md border bg-background shadow-xs focus-within:ring-2 dark:bg-input/30">
              <Sun className="size-4 dark:hidden" /><Moon className="hidden size-4 dark:block" />
              <select aria-label="Appearance" className="absolute inset-0 w-full cursor-pointer bg-background opacity-0"
                value={theme} onChange={event => setTheme(event.target.value as typeof theme)}>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
                <option value="amoled">AMOLED</option>
                <option value="system">System</option>
              </select>
            </label>
            <Button variant="outline" size="icon" asChild>
              <a href={REPO_URL} target="_blank" rel="noreferrer" aria-label="Source on GitHub">
                <Github className="h-[1.2rem] w-[1.2rem]" />
              </a>
            </Button>
            <Button onClick={onStart} className="hidden sm:inline-flex">
              Start tracking
            </Button>
          </div>
        </header>
      </Container>

      <main>
        <section className="pt-14 pb-16 sm:pt-20 sm:pb-24">
          <Container>
            <h1
              className="font-display text-balance text-[clamp(2.6rem,8vw,6rem)] leading-[0.94] font-semibold tracking-[-0.045em]"
            >
              Your year,
              <br />
              <span className="text-muted-foreground">one square <span className="whitespace-nowrap">at a time.</span></span>
            </h1>

            <p
              className="mt-7 max-w-xl text-base text-pretty text-muted-foreground sm:text-lg"
            >
              A habit tracker that runs entirely in your browser. Check in each day, watch the grid
              fill, and keep every record on your own device.
            </p>

            <div
              className="mt-9 flex flex-wrap items-center gap-2 sm:gap-3"
            >
              <Button size="lg" className="max-[360px]:px-3" onClick={onStart}>
                Start tracking
              </Button>
              <Button size="lg" variant="outline" asChild>
                <a href={REPO_URL} target="_blank" rel="noreferrer">
                  <Github className="h-4 w-4" />
                  View source
                </a>
              </Button>
            </div>
          </Container>

          {/* The grid is the one element allowed past the text rail. */}
          <div className="mx-auto mt-16 w-full max-w-[88rem] px-5 sm:mt-24 sm:px-8">
            <YearGrid />
          </div>
        </section>

        <Container>
          <Section id="views"
            title="Four ways to look at the same year."
            lede="Start with today's list, then zoom out to see which habits are sticking."
          >
            <div className="divide-y divide-border/60">
              {VIEWS.map((view) => (
                <div
                  key={view.name}
                  className="grid items-center gap-x-8 gap-y-4 py-7 sm:grid-cols-[5.5rem_minmax(0,1fr)] lg:grid-cols-[5.5rem_minmax(0,22rem)_minmax(0,1fr)]"
                >
                  <span className="font-mono text-xs text-muted-foreground">{view.span}</span>
                  <div>
                    <h3 className="font-semibold tracking-tight">{view.name}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{view.body}</p>
                  </div>
                  <div>{view.visual}</div>
                </div>
              ))}
            </div>
          </Section>

          <Section id="install"
            title="Install it like an app."
            lede="Habits is a progressive web app, so it can live in your dock or home screen and open without a connection."
          >
            <ol className="grid gap-10 sm:grid-cols-3">
              {INSTALL_STEPS.map((step, index) => (
                <li key={step}>
                  <span className="font-mono text-sm text-muted-foreground">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <p className="mt-3 text-muted-foreground">{step}</p>
                </li>
              ))}
            </ol>
          </Section>

          <Section id="faq" title="Questions.">
            <div className="divide-y divide-border/60 border-y border-border/60">
              {FAQ.map((item) => (
                <details key={item.question} className="lp-faq">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 font-medium tracking-tight [&::-webkit-details-marker]:hidden">
                    {item.question}
                    <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </summary>
                  <p className="max-w-2xl pb-6 text-muted-foreground">{item.answer}</p>
                </details>
              ))}
            </div>
          </Section>

          <section className="border-t border-border/60 py-20 sm:py-28">
            <h2 className="font-display max-w-[14ch] text-3xl font-semibold tracking-[-0.035em] text-pretty sm:text-5xl">
              Today is one square.
            </h2>
            <p className="mt-4 max-w-xl text-muted-foreground">
              Add your first habit and check it off. Nothing to sign up for.
            </p>
            <Button size="lg" className="mt-8" onClick={onStart}>
              Start tracking
            </Button>
          </section>

          <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border/60 py-8 font-mono text-xs text-muted-foreground">
            <span className="lowercase">habits</span>
            <div className="flex items-center gap-5">
              <a
                href={REPO_URL}
                target="_blank"
                rel="noreferrer"
                className="transition hover:text-foreground"
              >
                GitHub
              </a>
              <a
                href={`${REPO_URL}/blob/main/LICENSE`}
                target="_blank"
                rel="noreferrer"
                className="transition hover:text-foreground"
              >
                MIT
              </a>
            </div>
          </footer>
        </Container>
      </main>
    </div>
  );
}

type SectionProps = {
  id: string;
  title: string;
  lede?: string;
  children: ReactNode;
};

function Section({ id, title, lede, children }: SectionProps) {
  return (
    <section id={id} className="py-16">
      <h2 className="font-display max-w-[20ch] text-3xl font-semibold tracking-[-0.035em] text-pretty sm:text-4xl">
        {title}
      </h2>
      {lede && <p className="mt-5 max-w-2xl text-muted-foreground">{lede}</p>}
      <div className="mt-12">{children}</div>
    </section>
  );
}

/** A heatmap fragment whose width is proportional to the span it represents. */
function MiniHeatmap({ columns, color, seed }: { columns: number; color: HabitColor; seed: number }) {
  const hex = HABIT_COLOR_CONFIG[color].hex;
  const random = makeRandom(seed);
  // Batch by intensity instead of mounting one element per day.
  const paths = ["", "", "", "", ""];
  for (let col = 0; col < columns; col++) {
    for (let row = 0; row < 7; row++) {
      const level = random() > 0.6 ? 1 + Math.floor(random() * 4) : 0;
      paths[level] += "M" + col * 7 + " " + row * 7 + "h5v5h-5z";
    }
  }
  return (
    <svg width={columns * 7} viewBox={`0 0 ${columns * 7} 49`} className="max-w-full" aria-hidden="true">
      {paths.map((path, level) => (
        <path key={level} d={path} fill={level ? getCellBackground(hex, level) : "var(--border)"} />
      ))}
    </svg>
  );
}

/** Stats aggregates rather than a calendar, so it gets bars instead of squares. */
function MiniBars({ color }: { color: HabitColor }) {
  const hex = HABIT_COLOR_CONFIG[color].hex;
  const widths = [100, 72, 54, 31];

  return (
    <div className="w-full max-w-[13rem] space-y-[6px]" aria-hidden="true">
      {widths.map((width) => (
        <span
          key={width}
          className="block h-[5px] rounded-[1px]"
          style={{ width: `${width}%`, backgroundColor: getCellBackground(hex, 3) }}
        />
      ))}
    </div>
  );
}

function makeRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

const VIEWS: Array<{ span: string; name: string; body: string; visual: ReactNode }> = [
  {
    span: "1 day",
    name: "Today",
    body: "One row per habit. Tap or swipe to log today's check-in and meet your target.",
    visual: <MiniHeatmap columns={1} color="emerald" seed={7} />,
  },
  {
    span: "84 days",
    name: "Week",
    body: "The last twelve weeks side by side, where a slipping cadence shows up early.",
    visual: <MiniHeatmap columns={12} color="blue" seed={19} />,
  },
  {
    span: "365 days",
    name: "Overall",
    body: "January 1 through today, the whole year in a single grid per habit.",
    visual: <MiniHeatmap columns={53} color="violet" seed={41} />,
  },
  {
    span: "all time",
    name: "Stats",
    body: "Totals, week-over-week movement, a streak leaderboard, and the habits about to break.",
    visual: <MiniBars color="amber" />,
  },
];

const INSTALL_STEPS = [
  "Open habits in Chrome, Edge, or Safari.",
  "Choose Install from the address bar, or Share, then Add to Home Screen on iOS.",
  "Launch it from your dock or home screen. It opens offline with your data already there.",
];

const FAQ = [
  {
    question: "Where is my data stored?",
    answer:
      "In this browser's IndexedDB, under this site's origin. Clearing site data deletes it, so export a backup first.",
  },
  {
    question: "Does it sync between devices?",
    answer:
      "You can sync manually through a shared folder in supported browsers, or move an encrypted backup between devices. Restoring a backup replaces local history.",
  },
  {
    question: "Do I need an account?",
    answer: "No. There is no sign-up, and no server to sign up to.",
  },
  {
    question: "Can I track something more than once a day?",
    answer:
      "Yes. Set a daily target when you create the habit and check in as you go.",
  },
  {
    question: "What does it cost?",
    answer: "Nothing. Habits is MIT-licensed and the source is on GitHub.",
  },
];
