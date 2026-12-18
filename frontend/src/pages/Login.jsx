import { useSearchParams } from 'react-router';
import { Database, LineChart, ShieldCheck } from 'lucide-react';
import { googleLoginUrl } from '../lib/routes';
import BrandMark from '../components/layout/BrandMark';
import ThemeToggle from '../components/layout/ThemeToggle';
import HeroBackground from '../components/layout/HeroBackground';

function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38Z"
      />
    </svg>
  );
}

const HIGHLIGHTS = [
  {
    icon: Database,
    title: 'Natural-language to SQL',
    description: 'Turn plain-English market questions into inspectable, editable queries.',
  },
  {
    icon: ShieldCheck,
    title: 'Verified read-only data',
    description: 'Every chart is backed by an executed query over S&P 500 price history.',
  },
  {
    icon: LineChart,
    title: 'Live board refreshes',
    description: 'Pin visuals to custom dashboards and re-run them whenever you need.',
  },
];

export default function Login() {
  const [searchParams] = useSearchParams();
  const signInHref = googleLoginUrl(searchParams.get('next'));

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-canvas text-ink">
      <HeroBackground />

      <header className="relative z-10 flex h-20 items-center justify-between px-6 sm:px-10 lg:px-14">
        <BrandMark size="md" />
        <ThemeToggle />
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-6 pb-20 pt-8 text-center sm:px-10">
        <div className="mb-6 flex items-center justify-center animate-fade-up">
          <BrandMark size="xl" showWordmark={false} />
        </div>

        <div
          className="mb-7 inline-flex items-center gap-2 rounded-full border border-accent/30 bg-surface/75 px-4 py-1.5 font-mono text-xs font-medium tracking-wide text-accent backdrop-blur-sm animate-fade-up"
          style={{ animationDelay: '30ms' }}
        >
          <span className="h-2 w-2 rounded-full bg-accent" />
          S&amp;P 500 SQL Analytics Workspace
        </div>

        <h1
          className="font-display max-w-4xl text-5xl font-bold leading-[1.04] tracking-[-0.035em] text-ink sm:text-6xl lg:text-7xl animate-fade-up"
          style={{ animationDelay: '50ms' }}
        >
          Welcome to{' '}
          <span className="bg-linear-to-r from-accent via-emerald-400 to-accent-2 bg-clip-text text-transparent">
            Frameboard
          </span>
        </h1>

        <p
          className="mt-6 max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg lg:text-xl animate-fade-up"
          style={{ animationDelay: '100ms' }}
        >
          Ask questions in plain English, inspect the exact SQL behind every number,
          and build sharp, interactive S&amp;P 500 dashboards in seconds.
        </p>

        <div
          className="mt-10 flex flex-col items-center gap-4 animate-fade-up"
          style={{ animationDelay: '150ms' }}
        >
          <a
            href={signInHref}
            className="fb-interactive inline-flex h-13 items-center justify-center gap-3 rounded-xl bg-ink px-7 text-base font-semibold text-canvas shadow-lg hover:opacity-92 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          >
            <GoogleIcon />
            Sign in with Google
          </a>
          <span className="font-mono text-xs text-ink-muted">
            Read-only SQL sandbox · Full query transparency
          </span>
        </div>

        <div
          className="mt-16 grid w-full grid-cols-1 gap-4 text-left md:grid-cols-3 animate-fade-up"
          style={{ animationDelay: '220ms' }}
        >
          {HIGHLIGHTS.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="rounded-xl border border-line/90 bg-surface/70 p-5 backdrop-blur-sm transition-colors duration-200 hover:border-line-strong"
            >
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-lg border border-accent/25 bg-accent/10 text-accent">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="font-display text-base font-semibold text-ink">{title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{description}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
