import { getInitials } from '../../lib/format';

export default function Avatar({ user, size = 'md', className = '' }) {
  const dim = size === 'sm' ? 'h-8 w-8 text-xs' : 'h-9 w-9 text-xs';
  const label = user?.name || user?.email || '';
  const picture = user?.picture_url || user?.picture || user?.avatar_url || '';

  if (picture) {
    return (
      <img
        src={picture}
        alt={label || 'Profile'}
        referrerPolicy="no-referrer"
        className={`shrink-0 rounded-full border border-line-strong object-cover ${dim} ${className}`}
      />
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-line-strong bg-surface-raised font-mono font-semibold text-ink ${dim} ${className}`}
      aria-hidden="true"
    >
      {getInitials(label)}
    </span>
  );
}
