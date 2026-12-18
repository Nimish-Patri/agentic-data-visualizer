import { useEffect, useState } from 'react';
import { Eye, Link2, Loader2, Mail, UserPlus, X } from 'lucide-react';
import { getDashboardShares, shareDashboard, unshareDashboard } from '../../api';
import { dashboardUrl } from '../../lib/routes';
import Modal from '../ui/Modal';
import Input from '../ui/Input';
import Button from '../ui/Button';
import Avatar from '../ui/Avatar';
import Badge from '../ui/Badge';
import CopyButton from '../ui/CopyButton';
import IconButton from '../ui/IconButton';
import ErrorBanner from '../ui/ErrorBanner';

function ShareModalBody({ dashboardId, onShareCountChange }) {
  const [email, setEmail] = useState('');
  const [shares, setShares] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [removingId, setRemovingId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getDashboardShares(dashboardId)
      .then((data) => {
        if (!active) return;
        setShares(data);
        onShareCountChange?.(dashboardId, data.length);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [dashboardId, onShareCountChange]);

  async function handleShare(e) {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const added = await shareDashboard(dashboardId, trimmed);
      setShares((prev) => {
        const next = [added, ...prev.filter((s) => s.id !== added.id)];
        onShareCountChange?.(dashboardId, next.length);
        return next;
      });
      setEmail('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRemove(userId) {
    if (removingId !== null) return;
    setRemovingId(userId);
    setError('');
    try {
      await unshareDashboard(dashboardId, userId);
      setShares((prev) => {
        const next = prev.filter((s) => s.id !== userId);
        onShareCountChange?.(dashboardId, next.length);
        return next;
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <>
      <form onSubmit={handleShare} className="flex items-start gap-2.5">
        <Input
          type="email"
          icon={Mail}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="teammate@example.com"
          disabled={submitting}
          className="min-w-0 flex-1"
          autoFocus
        />
        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={submitting}
          disabled={!email.trim()}
        >
          {!submitting && <UserPlus className="h-4 w-4" />}
          Share
        </Button>
      </form>

      <p className="mt-2 text-xs text-ink-muted">
        Recipients can view charts and SQL queries, but cannot edit. They must have signed in at least once.
      </p>

      <div className="mt-4 flex items-center gap-2 rounded-lg border border-line bg-surface-raised/60 px-3 py-2">
        <Link2 className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-ink-muted">
          {dashboardUrl(dashboardId)}
        </span>
        <CopyButton text={dashboardUrl(dashboardId)} label="Copy link" />
      </div>

      <ErrorBanner message={error} className="mt-4 mb-0" />

      <div className="mt-5 border-t border-line pt-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="type-section text-ink-muted">Shared with</span>
          <span className="font-mono text-xs tabular-nums text-ink-muted">
            {shares.length}
          </span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-5 text-ink-muted">
            <Loader2 className="h-4 w-4 animate-spin" />
          </div>
        ) : shares.length === 0 ? (
          <p className="py-3 text-sm text-ink-muted">Not shared with anyone yet.</p>
        ) : (
          <ul className="max-h-56 space-y-2 overflow-y-auto pr-1">
            {shares.map((person) => (
              <li
                key={person.id}
                className="flex items-center gap-3 rounded-lg border border-line bg-surface-raised/60 px-3 py-2"
              >
                <Avatar user={person} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">
                    {person.name || person.email}
                  </p>
                  {person.name && (
                    <p className="truncate text-xs text-ink-muted">{person.email}</p>
                  )}
                </div>
                <Badge tone="neutral" mono={false} className="shrink-0">
                  <Eye className="h-3 w-3" />
                  View only
                </Badge>
                <IconButton
                  label={`Remove ${person.email}`}
                  size="sm"
                  tone="danger"
                  disabled={removingId === person.id}
                  onClick={() => handleRemove(person.id)}
                >
                  {removingId === person.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <X className="h-3.5 w-3.5" />
                  )}
                </IconButton>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

export default function ShareModal({
  open,
  dashboard,
  onClose,
  onShareCountChange,
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Share dashboard"
      description={
        dashboard?.title
          ? `Grant view-only access to "${dashboard.title}".`
          : 'Grant view-only access to this dashboard.'
      }
    >
      {open && dashboard?.id && (
        <ShareModalBody
          key={dashboard.id}
          dashboardId={dashboard.id}
          onShareCountChange={onShareCountChange}
        />
      )}
    </Modal>
  );
}
