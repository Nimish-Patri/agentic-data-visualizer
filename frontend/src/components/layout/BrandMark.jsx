export default function BrandMark({ showWordmark = true, size = 'md', className = '' }) {
  const dim = size === 'lg' ? 36 : 30;
  const textSize = size === 'lg' ? 'text-[26px]' : 'text-[19px]';

  return (
    <span className={`inline-flex items-center gap-2.5 leading-none select-none ${className}`}>
      <svg
        width={dim}
        height={dim}
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="block shrink-0"
      >
        <rect
          x="1"
          y="1"
          width="26"
          height="26"
          rx="7"
          fill="var(--fb-surface-raised)"
          stroke="var(--fb-line-strong)"
          strokeWidth="1.25"
        />
        <rect x="6" y="15" width="3.5" height="7" rx="1" fill="var(--fb-accent)" fillOpacity="0.45" />
        <rect x="12.25" y="10.5" width="3.5" height="11.5" rx="1" fill="var(--fb-accent)" fillOpacity="0.75" />
        <rect x="18.5" y="6" width="3.5" height="16" rx="1" fill="var(--fb-accent)" />
      </svg>
      {showWordmark && (
        <span
          className={`font-display block translate-y-[0.5px] font-bold leading-none tracking-tight text-ink ${textSize}`}
        >
          Frameboard
        </span>
      )}
    </span>
  );
}
