import { AlertCircle } from 'lucide-react';

export default function ErrorBanner({ message, className = '' }) {
  if (!message) return null;
  return (
    <div
      className={`mb-6 flex items-start gap-2.5 rounded-lg border border-danger/35 bg-danger/10 px-4 py-3 text-sm font-medium text-danger animate-fade-in ${className}`}
      role="alert"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
