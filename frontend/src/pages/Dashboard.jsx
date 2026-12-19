import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Eye, LineChart, Pencil, Plus, Share2, Users } from 'lucide-react';
import { verticalCompactor } from 'react-grid-layout';
import {
  deleteChart,
  getDashboard,
  refreshChart,
  updateChart,
  updateDashboardLayout,
} from '../api';
import { dashboardAddPath, dashboardChartEditPath, ROUTES } from '../lib/routes';
import {
  applyLayoutToCharts,
  chartsToLayout,
  GRID_COLS,
  layoutToPayload,
} from '../lib/dashboardLayout';
import WorkspaceLayout from '../components/layout/WorkspaceLayout';
import PageHeader from '../components/layout/PageHeader';
import DashboardGrid from '../components/dashboards/DashboardGrid';
import ShareModal from '../components/dashboards/ShareModal';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import ErrorBanner from '../components/ui/ErrorBanner';
import { ChartCardSkeleton } from '../components/ui/Skeleton';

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
  const [chartCounts, setChartCounts] = useState({});
  const layoutSaveSeqRef = useRef(0);
  const confirmedChartsRef = useRef([]);

  const loading = loadedBoardId !== dashboardId;
  const activeDashboard = loading ? null : dashboard;
  const editMode = !loading && editBoardId === dashboardId;

  useEffect(() => {
    let active = true;
    layoutSaveSeqRef.current += 1;
    getDashboard(dashboardId)
      .then((data) => {
        if (!active) return;
        confirmedChartsRef.current = data.charts || [];
        setDashboard(data);
        setChartCounts((prev) =>
          prev[dashboardId] === confirmedChartsRef.current.length
            ? prev
            : { ...prev, [dashboardId]: confirmedChartsRef.current.length }
        );
        setError('');
        setLoadedBoardId(dashboardId);
      })
      .catch((err) => {
        if (!active) return;
        confirmedChartsRef.current = [];
        setDashboard(null);
        setError(err.message);
        setLoadedBoardId(dashboardId);
      });
    return () => {
      active = false;
    };
  }, [dashboardId]);

  const handleChangeType = useCallback(
    async (chart, nextType) => {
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
        const sizeChanged =
          updated.layout &&
          chart.layout &&
          (updated.layout.w !== chart.layout.w || updated.layout.h !== chart.layout.h);
        if (sizeChanged) {
          const fresh = await getDashboard(dashboardId);
          confirmedChartsRef.current = fresh.charts || [];
          setDashboard(fresh);
        } else {
          setDashboard((prev) => {
            if (!prev) return prev;
            const nextCharts = prev.charts.map((c) => (c.id === chart.id ? updated : c));
            confirmedChartsRef.current = nextCharts;
            return { ...prev, charts: nextCharts };
          });
        }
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
    },
    [dashboardId]
  );

  const handleRefresh = useCallback(async (chartId) => {
    setRefreshingId(chartId);
    setError('');
    try {
      const updated = await refreshChart(chartId);
      setDashboard((prev) => {
        if (!prev) return prev;
        const nextCharts = prev.charts.map((c) => (c.id === chartId ? updated : c));
        confirmedChartsRef.current = nextCharts;
        return { ...prev, charts: nextCharts };
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setRefreshingId(null);
    }
  }, []);

  const handleDelete = useCallback(async (chartId) => {
    setDeletingId(chartId);
    setError('');
    try {
      await deleteChart(chartId);
      const nextCharts = confirmedChartsRef.current.filter((c) => c.id !== chartId);
      const compacted = verticalCompactor.compact(chartsToLayout(nextCharts), GRID_COLS);
      const syncedCharts = applyLayoutToCharts(nextCharts, compacted);
      confirmedChartsRef.current = syncedCharts;
      setDashboard((prev) => {
        if (!prev) return prev;
        const remaining = prev.charts.filter((c) => c.id !== chartId);
        const nextCompacted = verticalCompactor.compact(chartsToLayout(remaining), GRID_COLS);
        return { ...prev, charts: applyLayoutToCharts(remaining, nextCompacted) };
      });
      setChartCounts((prev) => ({ ...prev, [dashboardId]: syncedCharts.length }));
    } catch (err) {
      setError(err.message);
    } finally {
      setDeletingId(null);
    }
  }, [dashboardId]);

  const handleShareCountChange = useCallback((id, shareCount) => {
    setDashboard((prev) =>
      prev && prev.id === id && prev.share_count !== shareCount
        ? { ...prev, share_count: shareCount }
        : prev
    );
  }, []);

  const handleEditChart = useCallback(
    (chart) => {
      navigate(dashboardChartEditPath(dashboardId, chart.id), { state: { chart } });
    },
    [dashboardId, navigate]
  );

  const handleCommitLayout = useCallback(
    async (finalLayout) => {
      const seq = ++layoutSaveSeqRef.current;
      setError('');
      setDashboard((prev) =>
        prev ? { ...prev, charts: applyLayoutToCharts(prev.charts, finalLayout) } : prev
      );
      try {
        const res = await updateDashboardLayout(dashboardId, layoutToPayload(finalLayout));
        if (seq !== layoutSaveSeqRef.current) return;
        setDashboard((prev) => {
          if (!prev) return prev;
          const synced = applyLayoutToCharts(prev.charts, res.layouts || finalLayout);
          confirmedChartsRef.current = synced;
          return { ...prev, charts: synced };
        });
      } catch (err) {
        if (seq !== layoutSaveSeqRef.current) return;
        setDashboard((prev) =>
          prev ? { ...prev, charts: confirmedChartsRef.current } : prev
        );
        setError(err.message || 'Failed to save dashboard layout.');
      }
    },
    [dashboardId]
  );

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
      chartCounts={chartCounts}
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
          <DashboardGrid
            charts={activeDashboard.charts}
            editMode={editMode}
            isOwner={isOwner}
            refreshingId={refreshingId}
            deletingId={deletingId}
            onEditChart={handleEditChart}
            onChangeType={handleChangeType}
            onRefresh={handleRefresh}
            onDelete={handleDelete}
            onCommitLayout={handleCommitLayout}
          />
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
