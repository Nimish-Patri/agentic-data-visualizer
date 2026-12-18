import { BarChart3 } from 'lucide-react';

export default function Login() {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-lg border border-zinc-800 bg-zinc-900 p-8">
        <div className="flex items-center gap-2.5 mb-2">
          <BarChart3 className="h-5 w-5 text-zinc-300" />
          <h1 className="text-lg font-semibold tracking-tight">S&P 500 Analytics</h1>
        </div>
        <p className="text-sm text-zinc-400 mb-6">
          Sign in to create dashboards and query historical S&P 500 market data.
        </p>
        <a
          href="/api/auth/google/login"
          className="flex w-full items-center justify-center rounded-md bg-zinc-100 px-4 py-2.5 text-sm font-medium text-zinc-950 hover:bg-zinc-200 transition-colors"
        >
          Sign in with Google
        </a>
      </div>
    </div>
  );
}
