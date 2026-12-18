import { useEffect, useRef } from 'react';
import SchemaPanel from './SchemaPanel';
import ChatMessage from './ChatMessage';
import SuggestedPrompts from './SuggestedPrompts';
import ChatComposer from './ChatComposer';
import { ChatSkeleton } from '../ui/Skeleton';

export default function ChatPanel({
  schema,
  messages,
  input,
  onInputChange,
  onSend,
  onSelectPrompt,
  loading = false,
}) {
  const bottomRef = useRef(null);
  const showSuggestions = messages.every((m) => m.role !== 'user');

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, loading]);

  return (
    <aside className="flex min-h-[380px] flex-col overflow-hidden border-t border-line bg-surface lg:h-full lg:min-h-0 lg:border-l lg:border-t-0">
      <SchemaPanel schema={schema} />

      <div className="flex-1 overflow-y-auto px-4 py-4">
        <div className="space-y-3">
          {messages.map((msg, idx) => (
            <ChatMessage key={idx} message={msg} />
          ))}
          {loading && <ChatSkeleton />}
          <div ref={bottomRef} />
        </div>
      </div>

      {showSuggestions && (
        <SuggestedPrompts
          schema={schema}
          onSelect={onSelectPrompt}
          disabled={loading}
        />
      )}

      <ChatComposer
        value={input}
        onChange={onInputChange}
        onSubmit={onSend}
        disabled={loading}
        tableName={schema?.table}
      />
    </aside>
  );
}
