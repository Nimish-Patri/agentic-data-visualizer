export default function ChatMessage({ message }) {
  const isUser = message.role === 'user';

  return (
    <div className={`flex animate-fade-up ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[92%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
          isUser
            ? 'border border-accent/35 bg-accent/14 text-ink'
            : 'border border-line bg-surface-raised text-ink'
        }`}
      >
        {!isUser && (
          <div className="type-section mb-1.5 text-accent">Framespace SQL</div>
        )}
        <p className="whitespace-pre-wrap break-words">{message.content}</p>
      </div>
    </div>
  );
}
