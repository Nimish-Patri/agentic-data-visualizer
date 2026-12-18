import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { LineChart, Plus } from 'lucide-react';
import { deleteChart, getDashboard, refreshChart } from '../api';
import WorkspaceLayout from '../components/layout/WorkspaceLayout';
import PageHeader from '../components/layout/PageHeader';
import ChartCard from '../components/charts/ChartCard';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import ErrorBanner from '../components/ui/ErrorBanner';
import { ChartCardSkeleton } from '../components/ui/Skeleton';
import { staggerDelay } from '../lib/format';

export default function Dashboard({ user, onSignOut }) {
  const { dashboardId } = useParams();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshingId, setRefreshingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    let active = true;
    getDashboard(dashboardId)
      .then((data) => {
        if (active) setDashboard(data);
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
  }, [dashboardId]);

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

  const addButton = dashboard && (
    <Link to={`/d/${dashboardId}/add`}>
      <Button variant="primary" size="md">
        <Plus className="h-4 w-4" />
        Add visual
      </Button>
    </Link>
  );

  return (
    <WorkspaceLayout
      user={user}
      onSignOut={onSignOut}
      breadcrumbs={[
        { label: 'Dashboards', to: '/' },
        { label: dashboard ? dashboard.title : 'Board' },
      ]}
      menuActions={addButton}
    >
      <main className="mx-auto w-full max-w-7xl px-5 py-8 sm:px-8 sm:py-10">
        {dashboard && (
          <PageHeader
            title={dashboard.title}
            description={`${dashboard.charts.length} ${
              dashboard.charts.length === 1 ? 'saved SQL visual' : 'saved SQL visuals'
            }`}
          />
        )}

        <ErrorBanner message={error} />

        {loading ? (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <ChartCardSkeleton />
            <ChartCardSkeleton />
          </div>
        ) : !dashboard ? (
          <EmptyState
            icon={LineChart}
            title="Dashboard not found"
            description="This board may have been deleted or you do not have access to it."
            action={
              <Link to="/">
                <Button variant="secondary" size="md">
                  Back to dashboards
                </Button>
              </Link>
            }
          />
        ) : dashboard.charts.length === 0 ? (
          <EmptyState
            icon={LineChart}
            title="No visuals on this board"
            description="Ask a natural-language question or write SQL to add your first chart."
            action={addButton}
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            {dashboard.charts.map((chart, idx) => (
              <ChartCard
                key={chart.id}
                chart={chart}
                refreshing={refreshingId === chart.id}
                deleting={deletingId === chart.id}
                onRefresh={handleRefresh}
                onDelete={handleDelete}
                style={staggerDelay(idx)}
              />
            ))}
          </div>
        )}
      </main>
    </WorkspaceLayout>
  );
}
