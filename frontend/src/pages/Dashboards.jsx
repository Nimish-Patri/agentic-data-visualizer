import { useEffect, useState } from 'react';
import { LayoutGrid, Plus } from 'lucide-react';
import {
  createDashboard,
  deleteDashboard,
  listDashboards,
  renameDashboard,
} from '../api';
import {
  deleteDashboardDescription,
  getDashboardDescription,
  setDashboardDescription,
} from '../lib/dashboardMeta';
import WorkspaceLayout from '../components/layout/WorkspaceLayout';
import PageHeader from '../components/layout/PageHeader';
import DashboardTile from '../components/dashboards/DashboardTile';
import DashboardModal from '../components/dashboards/DashboardModal';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import ErrorBanner from '../components/ui/ErrorBanner';
import { DashboardTileSkeleton } from '../components/ui/Skeleton';
import { staggerDelay } from '../lib/format';

export default function Dashboards({ user, onSignOut }) {
  const [dashboards, setDashboards] = useState([]);
  const [descriptions, setDescriptions] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [editingBoard, setEditingBoard] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    listDashboards()
      .then((data) => {
        if (!active) return;
        setDashboards(data);
        const map = {};
        for (const b of data) {
          map[b.id] = getDashboardDescription(b.id);
        }
        setDescriptions(map);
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

  function handleCreatedLocally(created, description) {
    setDashboards((prev) => [created, ...prev]);
    if (description) {
      setDescriptions((prev) => ({ ...prev, [created.id]: description }));
    }
  }

  async function handleCreateSubmit(title, description) {
    setSubmitting(true);
    setError('');
    try {
      const created = await createDashboard(title);
      if (description) {
        setDashboardDescription(created.id, description);
      }
      handleCreatedLocally(created, description);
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
      const updated = await renameDashboard(editingBoard.id, title);
      setDashboardDescription(editingBoard.id, description);
      setDashboards((prev) =>
        prev.map((d) =>
          d.id === editingBoard.id ? { ...d, title: updated.title } : d
        )
      );
      setDescriptions((prev) => ({ ...prev, [editingBoard.id]: description }));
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
      deleteDashboardDescription(id);
      setDashboards((prev) => prev.filter((d) => d.id !== id));
    } catch (err) {
      setError(err.message);
    }
  }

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
          description="Organize saved S&P 500 SQL visuals into focused boards."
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
            description="Create your first board to start saving S&P 500 SQL charts."
            action={createButton}
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {dashboards.map((board, idx) => (
              <DashboardTile
                key={board.id}
                board={board}
                description={descriptions[board.id] || ''}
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
        initialDescription={editingBoard ? descriptions[editingBoard.id] || '' : ''}
        submitting={submitting}
        onSubmit={handleEditSubmit}
        onClose={() => setEditingBoard(null)}
      />
    </WorkspaceLayout>
  );
}
