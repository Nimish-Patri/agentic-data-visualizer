import { useEffect, useRef } from 'react';
import { ArrowUp } from 'lucide-react';
import Button from '../ui/Button';

export default function ChatComposer({
  value,
  onChange,
  onSubmit,
  disabled = false,
  tableName = '',
}) {
  const textareaRef = useRef(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [value]);

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (value.trim() && !disabled) {
        onSubmit();
      }
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim() && !disabled) onSubmit();
      }}
      className="border-t border-line bg-surface p-3"
    >
      <div className="flex items-end gap-2 rounded-lg border border-line bg-canvas p-2 transition-colors focus-within:border-accent/70 focus-within:ring-2 focus-within:ring-accent/20">
        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder={
            tableName
              ? `Ask a question about ${tableName}...`
              : 'Ask a question about your dataset...'
          }
          className="max-h-[132px] min-h-[24px] flex-1 resize-none bg-transparent px-1 py-1 text-sm text-ink placeholder:text-ink-muted/70 focus:outline-none disabled:opacity-50"
        />
        <Button
          type="submit"
          variant="primary"
          size="sm"
          disabled={disabled || !value.trim()}
          aria-label="Send prompt"
          className="h-8 w-8 px-0"
        >
          <ArrowUp className="h-4 w-4" />
        </Button>
      </div>
      <p className="mt-1.5 px-1 text-[10px] text-ink-muted/80">
        Enter to send, Shift+Enter for newline
      </p>
    </form>
  );
}
