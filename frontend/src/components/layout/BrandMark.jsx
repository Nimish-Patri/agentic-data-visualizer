const SIZE_MAP = {
  md: { dim: 32, text: 'text-[19px]' },
  lg: { dim: 38, text: 'text-[26px]' },
  xl: { dim: 64, text: 'text-[32px]' },
};

export default function BrandMark({ showWordmark = true, size = 'md', className = '' }) {
  const { dim, text } = SIZE_MAP[size] ?? SIZE_MAP.md;

  return (
    <span className={`inline-flex items-center gap-2.5 leading-none select-none ${className}`}>
      <img
        src="/logo.svg"
        alt={showWordmark ? '' : 'Frameboard'}
        width={dim}
        height={dim}
        draggable={false}
        className="block shrink-0 object-contain"
        style={{ width: dim, height: dim }}
      />
      {showWordmark && (
        <span
          className={`font-display block translate-y-[0.5px] font-bold leading-none tracking-tight text-ink ${text}`}
        >
          Frameboard
        </span>
      )}
    </span>
  );
}
