import { Link } from 'react-router';
import { Clock, Eye, LayoutDashboard, Pencil, Share2, Users } from 'lucide-react';
import { dashboardPath } from '../../lib/routes';
import Pane from '../ui/Pane';
import Badge from '../ui/Badge';
import IconButton from '../ui/IconButton';
import ConfirmButton from '../ui/ConfirmButton';
import { formatDashboardStatus, formatShortDate } from '../../lib/format';

export default function DashboardTile({
  board,
  now,
  onShare,
  onEdit,
  onDelete,
  style,
}) {
  const isOwner = board.is_owner !== false;
  const description = board.description || '';
  const ownerLabel = board.owner?.name || board.owner?.email || '';
  const shareCount = board.share_count || 0;

  return (
    <Pane
      hoverLift
      className="group relative flex h-full flex-col justify-between overflow-hidden p-6 animate-fade-up"
      style={style}
    >
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-linear-to-r ${
          isOwner
            ? 'from-accent/65 via-accent-2/75 to-accent-2'
            : 'from-line via-line-strong/80 to-line-strong'
        } opacity-65 transition-opacity duration-200 group-hover:opacity-100`}
        aria-hidden="true"
      />

      <div className="flex items-start justify-between gap-3">
        <Link
          to={dashboardPath(board.id)}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors ${
            isOwner
              ? 'border-accent/25 bg-accent/10 text-accent group-hover:border-accent/45'
              : 'border-line-strong bg-surface-raised text-ink-muted group-hover:text-ink'
          }`}
          aria-label={`Open ${board.title}`}
        >
          <LayoutDashboard className="h-5 w-5" />
        </Link>

        {isOwner ? (
          <div className="flex items-center gap-1">
            {onShare && (
              <IconButton label="Share dashboard" onClick={() => onShare(board)}>
                <Share2 className="h-4 w-4" />
              </IconButton>
            )}
            <IconButton label="Edit dashboard" onClick={() => onEdit(board)}>
              <Pencil className="h-4 w-4" />
            </IconButton>
            <ConfirmButton
              label="Delete dashboard"
              confirmLabel="Confirm delete dashboard"
              onConfirm={() => onDelete(board.id)}
            />
          </div>
        ) : (
          <Badge tone="neutral" mono={false}>
            <Eye className="h-3 w-3" />
            View only
          </Badge>
        )}
      </div>

      <Link to={dashboardPath(board.id)} className="mt-5 block flex-1">
        <h2 className="type-title line-clamp-1 text-ink transition-colors group-hover:text-accent">
          {board.title}
        </h2>
        <p className="mt-2 line-clamp-2 min-h-[2.75rem] text-sm leading-relaxed text-ink-muted">
          {description ||
            (isOwner
              ? 'No description added yet. Click edit to describe this board.'
              : 'Shared dashboard with view-only access.')}
        </p>
      </Link>

      <div className="mt-6 flex items-center justify-between gap-3 border-t border-line pt-4">
        <div className="flex min-w-0 items-center gap-2">
          <Badge tone={board.chart_count > 0 ? 'accent' : 'neutral'}>
            {board.chart_count} {board.chart_count === 1 ? 'visual' : 'visuals'}
          </Badge>
          {isOwner && shareCount > 0 && (
            <Badge tone="neutral" mono={false}>
              <Users className="h-3 w-3" />
              Shared · {shareCount}
            </Badge>
          )}
        </div>
        {isOwner ? (
          <span
            className="inline-flex shrink-0 items-center gap-1.5 text-xs text-ink-muted"
            title={formatShortDate(board.updated_at || board.created_at)}
          >
            <Clock className="h-3.5 w-3.5" />
            {formatDashboardStatus(board, now)}
          </span>
        ) : (
          <span
            className="truncate text-xs text-ink-muted"
            title={board.owner?.email ? `Shared by ${board.owner.email}` : undefined}
          >
            {ownerLabel ? `by ${ownerLabel}` : formatDashboardStatus(board, now)}
          </span>
        )}
      </div>
    </Pane>
  );
}
