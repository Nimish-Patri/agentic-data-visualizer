import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { LayoutGrid, Plus } from 'lucide-react';
import {
  createDashboard,
  deleteDashboard,
  listDashboards,
  renameDashboard,
} from '../api';
import WorkspaceLayout from '../components/layout/WorkspaceLayout';
import PageHeader from '../components/layout/PageHeader';
import DashboardTile from '../components/dashboards/DashboardTile';
import DashboardModal from '../components/dashboards/DashboardModal';
import ShareModal from '../components/dashboards/ShareModal';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import ErrorBanner from '../components/ui/ErrorBanner';
import { DashboardTileSkeleton } from '../components/ui/Skeleton';
import { staggerDelay } from '../lib/format';
import { dashboardPath } from '../lib/routes';

export default function Dashboards({ user, onSignOut }) {
  const navigate = useNavigate();
  const [dashboards, setDashboards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [editingBoard, setEditingBoard] = useState(null);
  const [sharingBoard, setSharingBoard] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    let active = true;
    listDashboards()
      .then((data) => {
        if (!active) return;
        setDashboards(data);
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
  }, []);

  function handleCreatedLocally(created) {
    setDashboards((prev) => [created, ...prev]);
    navigate(dashboardPath(created.id));
  }

  async function handleCreateSubmit(title, description) {
    setSubmitting(true);
    setError('');
    try {
      const created = await createDashboard(title, description);
      handleCreatedLocally(created);
      setCreateOpen(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEditSubmit(title, description) {
    if (!editingBoard) return;
    setSubmitting(true);
    setError('');
    try {
      const updated = await renameDashboard(editingBoard.id, title, description);
      setDashboards((prev) =>
        prev.map((d) => (d.id === editingBoard.id ? { ...d, ...updated } : d))
      );
      setNow(Date.now());
      setEditingBoard(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id) {
    setError('');
    try {
      await deleteDashboard(id);
      setDashboards((prev) => prev.filter((d) => d.id !== id));
    } catch (err) {
      setError(err.message);
    }
  }

  const handleShareCountChange = useCallback((id, shareCount) => {
    setDashboards((prev) =>
      prev.map((d) =>
        d.id === id && d.share_count !== shareCount ? { ...d, share_count: shareCount } : d
      )
    );
  }, []);

  const createButton = (
    <Button variant="primary" size="lg" onClick={() => setCreateOpen(true)}>
      <Plus className="h-4 w-4" />
      Create
    </Button>
  );

  return (
    <WorkspaceLayout
      user={user}
      onSignOut={onSignOut}
      dashboards={dashboards}
      onDashboardCreated={handleCreatedLocally}
      breadcrumbs={[{ label: 'Dashboards' }]}
    >
      <main className="mx-auto w-full max-w-7xl px-5 py-8 sm:px-8 sm:py-10">
        <PageHeader
          title="Dashboards"
          description="Organize saved visuals from your dataset into focused boards."
          actions={createButton}
        />

        <ErrorBanner message={error} />

        {loading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <DashboardTileSkeleton key={i} />
            ))}
          </div>
        ) : dashboards.length === 0 ? (
          <EmptyState
            icon={LayoutGrid}
            title="No dashboards yet"
            description="Create your first board to start saving SQL charts."
            action={createButton}
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {dashboards.map((board, idx) => (
              <DashboardTile
                key={board.id}
                board={board}
                now={now}
                onShare={setSharingBoard}
                onEdit={setEditingBoard}
                onDelete={handleDelete}
                style={staggerDelay(idx)}
              />
            ))}
          </div>
        )}
      </main>

      <DashboardModal
        open={createOpen}
        mode="create"
        submitting={submitting}
        onSubmit={handleCreateSubmit}
        onClose={() => setCreateOpen(false)}
      />

      <DashboardModal
        open={Boolean(editingBoard)}
        mode="edit"
        initialTitle={editingBoard?.title || ''}
        initialDescription={editingBoard?.description || ''}
        submitting={submitting}
        onSubmit={handleEditSubmit}
        onClose={() => setEditingBoard(null)}
      />

      <ShareModal
        open={Boolean(sharingBoard)}
        dashboard={sharingBoard}
        onClose={() => setSharingBoard(null)}
        onShareCountChange={handleShareCountChange}
      />
    </WorkspaceLayout>
  );
}
