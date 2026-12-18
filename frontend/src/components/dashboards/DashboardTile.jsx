import { Link } from 'react-router';
import { Calendar, LayoutDashboard, Pencil } from 'lucide-react';
import Pane from '../ui/Pane';
import Badge from '../ui/Badge';
import IconButton from '../ui/IconButton';
import ConfirmButton from '../ui/ConfirmButton';
import { formatShortDate } from '../../lib/format';

export default function DashboardTile({
  board,
  description = '',
  onEdit,
  onDelete,
  style,
}) {
  return (
    <Pane
      hoverLift
      className="group relative flex h-full flex-col justify-between overflow-hidden p-6 animate-fade-up"
      style={style}
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-accent/70 via-accent-2/40 to-transparent opacity-65 transition-opacity duration-200 group-hover:opacity-100"
        aria-hidden="true"
      />

      <div className="flex items-start justify-between gap-3">
        <Link
          to={`/d/${board.id}`}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-accent/25 bg-accent/10 text-accent transition-colors group-hover:border-accent/45"
          aria-label={`Open ${board.title}`}
        >
          <LayoutDashboard className="h-5 w-5" />
        </Link>

        <div className="flex items-center gap-1">
          <IconButton label="Edit dashboard" onClick={() => onEdit(board)}>
            <Pencil className="h-4 w-4" />
          </IconButton>
          <ConfirmButton
            label="Delete dashboard"
            confirmLabel="Confirm delete dashboard"
            onConfirm={() => onDelete(board.id)}
          />
        </div>
      </div>

      <Link to={`/d/${board.id}`} className="mt-5 block flex-1">
        <h2 className="type-title line-clamp-1 text-ink transition-colors group-hover:text-accent">
          {board.title}
        </h2>
        <p className="mt-2 line-clamp-2 min-h-[2.75rem] text-sm leading-relaxed text-ink-muted">
          {description || 'No description added yet. Click edit to describe this board.'}
        </p>
      </Link>

      <div className="mt-6 flex items-center justify-between gap-3 border-t border-line pt-4">
        <Badge tone={board.chart_count > 0 ? 'accent' : 'neutral'}>
          {board.chart_count} {board.chart_count === 1 ? 'visual' : 'visuals'}
        </Badge>
        <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-ink-muted">
          <Calendar className="h-3.5 w-3.5" />
          {formatShortDate(board.created_at)}
        </span>
      </div>
    </Pane>
  );
}
