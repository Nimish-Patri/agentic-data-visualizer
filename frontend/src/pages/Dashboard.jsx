import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Eye, LineChart, Pencil, Plus, Share2, Users } from 'lucide-react';
import {
  deleteChart,
  getDashboard,
  refreshChart,
  reorderCharts,
  updateChart,
} from '../api';
import { dashboardAddPath, dashboardChartEditPath, ROUTES } from '../lib/routes';
import WorkspaceLayout from '../components/layout/WorkspaceLayout';
import PageHeader from '../components/layout/PageHeader';
import ChartCard from '../components/charts/ChartCard';
import ShareModal from '../components/dashboards/ShareModal';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import ErrorBanner from '../components/ui/ErrorBanner';
import { ChartCardSkeleton } from '../components/ui/Skeleton';
import { staggerDelay } from '../lib/format';

export default function Dashboard({ user, onSignOut }) {
  const { dashboardId } = useParams();
  const navigate = useNavigate();
  const [loadedBoardId, setLoadedBoardId] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState('');
  const [refreshingId, setRefreshingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [editBoardId, setEditBoardId] = useState(null);
  const [draggedId, setDraggedId] = useState(null);
  const [dragOverId, setDragOverId] = useState(null);

  const loading = loadedBoardId !== dashboardId;
  const activeDashboard = loading ? null : dashboard;
  const editMode = !loading && editBoardId === dashboardId;

  useEffect(() => {
    let active = true;
    getDashboard(dashboardId)
      .then((data) => {
        if (!active) return;
        setDashboard(data);
        setError('');
        setLoadedBoardId(dashboardId);
      })
      .catch((err) => {
        if (!active) return;
        setDashboard(null);
        setError(err.message);
        setLoadedBoardId(dashboardId);
      });
    return () => {
      active = false;
    };
  }, [dashboardId]);

  async function handleChangeType(chart, nextType) {
    if (nextType === chart.chart_type) return;
    const prevType = chart.chart_type;
    setError('');
    setDashboard((prev) =>
      prev
        ? {
            ...prev,
            charts: prev.charts.map((c) =>
              c.id === chart.id ? { ...c, chart_type: nextType } : c
            ),
          }
        : prev
    );
    try {
      const updated = await updateChart(chart.id, {
        title: chart.title,
        chart_type: nextType,
        x_key: chart.x_key,
        y_key: chart.y_key,
        sql_query: chart.sql_query,
        explanation: chart.explanation || '',
        data: chart.data,
      });
      setDashboard((prev) =>
        prev
          ? {
              ...prev,
              charts: prev.charts.map((c) => (c.id === chart.id ? updated : c)),
            }
          : prev
      );
    } catch (err) {
      setDashboard((prev) =>
        prev
          ? {
              ...prev,
              charts: prev.charts.map((c) =>
                c.id === chart.id ? { ...c, chart_type: prevType } : c
              ),
            }
          : prev
      );
      setError(err.message || 'Failed to update chart type.');
    }
  }

  async function handleRefresh(chartId) {
    setRefreshingId(chartId);
    setError('');
    try {
      const updated = await refreshChart(chartId);
      setDashboard((prev) => ({
        ...prev,
        charts: prev.charts.map((c) => (c.id === chartId ? updated : c)),
      }));
    } catch (err) {
      setError(err.message);
    } finally {
      setRefreshingId(null);
    }
  }

  async function handleDelete(chartId) {
    setDeletingId(chartId);
    setError('');
    try {
      await deleteChart(chartId);
      setDashboard((prev) => ({
        ...prev,
        charts: prev.charts.filter((c) => c.id !== chartId),
      }));
    } catch (err) {
      setError(err.message);
    } finally {
      setDeletingId(null);
    }
  }

  const handleShareCountChange = useCallback((id, shareCount) => {
    setDashboard((prev) =>
      prev && prev.id === id && prev.share_count !== shareCount
        ? { ...prev, share_count: shareCount }
        : prev
    );
  }, []);

  function handleEditChart(chart) {
    navigate(dashboardChartEditPath(dashboardId, chart.id), { state: { chart } });
  }

  function handleDragStart(e, chartId) {
    setDraggedId(chartId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(chartId));
  }

  function handleDragOver(e, chartId) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (draggedId !== null && draggedId !== chartId) {
      setDragOverId(chartId);
    }
  }

  function handleDragLeave(chartId) {
    setDragOverId((prev) => (prev === chartId ? null : prev));
  }

  async function handleDrop(e, targetId) {
    e.preventDefault();
    setDragOverId(null);
    const rawId = e.dataTransfer.getData('text/plain');
    const sourceId = draggedId ?? (rawId ? Number(rawId) : null);
    setDraggedId(null);
    if (!Number.isFinite(sourceId) || sourceId === targetId || !dashboard) return;

    const prevCharts = dashboard.charts;
    const fromIndex = prevCharts.findIndex((c) => c.id === sourceId);
    const toIndex = prevCharts.findIndex((c) => c.id === targetId);
    if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) return;

    const nextCharts = [...prevCharts];
    const [moved] = nextCharts.splice(fromIndex, 1);
    nextCharts.splice(toIndex, 0, moved);

    setError('');
    setDashboard((prev) => (prev ? { ...prev, charts: nextCharts } : prev));
    try {
      await reorderCharts(
        dashboardId,
        nextCharts.map((c) => c.id)
      );
    } catch (err) {
      setDashboard((prev) => (prev ? { ...prev, charts: prevCharts } : prev));
      setError(err.message || 'Failed to save new chart order.');
    }
  }

  function handleDragEnd() {
    setDraggedId(null);
    setDragOverId(null);
  }

  const isOwner = activeDashboard ? activeDashboard.is_owner !== false : false;
  const ownerLabel = activeDashboard?.owner?.name || activeDashboard?.owner?.email || '';
  const visualCountText = activeDashboard
    ? `${activeDashboard.charts.length} ${
        activeDashboard.charts.length === 1 ? 'saved visual' : 'saved visuals'
      }`
    : '';
  const headerDescription = activeDashboard
    ? [
        activeDashboard.description || null,
        visualCountText,
        !isOwner && ownerLabel ? `Shared by ${ownerLabel}` : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : '';

  const addButton = isOwner && (
    <Link to={dashboardAddPath(dashboardId)}>
      <Button variant="primary" size="md">
        <Plus className="h-4 w-4" />
        Add visual
      </Button>
    </Link>
  );

  const menuActions = isOwner ? (
    <div className="flex items-center gap-2">
      {activeDashboard.charts.length > 0 && (
        <Button
          variant={editMode ? 'secondary-active' : 'secondary'}
          size="md"
          onClick={() => {
            setEditBoardId((prev) => (prev === dashboardId ? null : dashboardId));
            setDraggedId(null);
            setDragOverId(null);
          }}
          aria-pressed={editMode}
        >
          <Pencil className="h-4 w-4" />
          Edit
        </Button>
      )}
      {addButton}
      <Button variant="secondary" size="md" onClick={() => setShareOpen(true)}>
        <Share2 className="h-4 w-4" />
        Share
        {activeDashboard.share_count > 0 && (
          <span className="font-mono text-xs text-ink-muted">
            {activeDashboard.share_count}
          </span>
        )}
      </Button>
    </div>
  ) : null;

  return (
    <WorkspaceLayout
      user={user}
      onSignOut={onSignOut}
      breadcrumbs={[
        { label: 'Dashboards', to: ROUTES.dashboards },
        { label: activeDashboard ? activeDashboard.title : 'Board' },
      ]}
      menuActions={menuActions}
    >
      <main className="mx-auto w-full max-w-7xl px-5 py-8 sm:px-8 sm:py-10">
        {activeDashboard && (
          <PageHeader
            title={activeDashboard.title}
            description={headerDescription}
            actions={
              !isOwner ? (
                <Badge tone="neutral" mono={false}>
                  <Eye className="h-3.5 w-3.5" />
                  View only
                </Badge>
              ) : activeDashboard.share_count > 0 ? (
                <Badge tone="neutral" mono={false}>
                  <Users className="h-3.5 w-3.5" />
                  Shared · {activeDashboard.share_count}
                </Badge>
              ) : null
            }
          />
        )}

        <ErrorBanner message={loading ? '' : error} />

        {loading ? (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <ChartCardSkeleton />
            <ChartCardSkeleton />
          </div>
        ) : !activeDashboard ? (
          <EmptyState
            icon={LineChart}
            title="Dashboard not found"
            description="This board may have been deleted or you do not have access to it."
            action={
              <Link to={ROUTES.dashboards}>
                <Button variant="secondary" size="md">
                  Back to dashboards
                </Button>
              </Link>
            }
          />
        ) : activeDashboard.charts.length === 0 ? (
          <EmptyState
            icon={LineChart}
            title="No visuals on this board"
            description={
              isOwner
                ? 'Ask a natural-language question or write SQL to add your first chart.'
                : 'This shared dashboard does not have any visuals yet.'
            }
            action={isOwner ? addButton : null}
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            {activeDashboard.charts.map((chart, idx) => (
              <ChartCard
                key={chart.id}
                chart={chart}
                editMode={editMode && isOwner}
                dragging={draggedId === chart.id}
                dragOver={dragOverId === chart.id}
                onEdit={handleEditChart}
                onDragStart={(e) => handleDragStart(e, chart.id)}
                onDragOver={(e) => handleDragOver(e, chart.id)}
                onDragLeave={() => handleDragLeave(chart.id)}
                onDrop={(e) => handleDrop(e, chart.id)}
                onDragEnd={handleDragEnd}
                refreshing={refreshingId === chart.id}
                deleting={deletingId === chart.id}
                onChangeType={
                  isOwner ? (nextType) => handleChangeType(chart, nextType) : undefined
                }
                onRefresh={isOwner ? handleRefresh : undefined}
                onDelete={isOwner ? handleDelete : undefined}
                style={staggerDelay(idx)}
              />
            ))}
          </div>
        )}
      </main>

      {isOwner && (
        <ShareModal
          open={shareOpen}
          dashboard={activeDashboard}
          onClose={() => setShareOpen(false)}
          onShareCountChange={handleShareCountChange}
        />
      )}
    </WorkspaceLayout>
  );
}
