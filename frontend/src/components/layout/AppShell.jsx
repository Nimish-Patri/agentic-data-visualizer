export default function AppShell({ children, className = '' }) {
  return (
    <div className={`min-h-screen bg-canvas text-ink ambient-wash ${className}`}>
      {children}
    </div>
  );
}
