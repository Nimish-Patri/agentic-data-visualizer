import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, Code, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { deleteChart, getDashboard, refreshChart } from '../api';
import ChartCard from '../components/ChartCard';

export default function Dashboard() {
  const { dashboardId } = useParams();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshingId, setRefreshingId] = useState(null);
  const [openSqlIds, setOpenSqlIds] = useState({});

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
    setError('');
    try {
      await deleteChart(chartId);
      setDashboard((prev) => ({
        ...prev,
        charts: prev.charts.filter((c) => c.id !== chartId),
      }));
    } catch (err) {
      setError(err.message);
    }
  }

  function toggleSql(chartId) {
    setOpenSqlIds((prev) => ({ ...prev, [chartId]: !prev[chartId] }));
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800 bg-zinc-900/60">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-zinc-100"
            >
              <ArrowLeft className="h-4 w-4" />
              Dashboards
            </Link>
            <span className="text-zinc-700">/</span>
            <h1 className="text-base font-semibold tracking-tight">
              {dashboard ? dashboard.title : 'Dashboard'}
            </h1>
          </div>
          {dashboard && (
            <Link
              to={`/d/${dashboardId}/add`}
              className="inline-flex items-center gap-1.5 rounded-md bg-zinc-100 px-3.5 py-1.5 text-sm font-medium text-zinc-950 hover:bg-zinc-200 transition-colors"
            >
              <Plus className="h-4 w-4" />
              Add visual
            </Link>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        {error && (
          <div className="mb-4 rounded-md border border-red-900/60 bg-red-950/40 px-4 py-2.5 text-sm text-red-300">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-12 text-sm text-zinc-500">Loading dashboard...</div>
        ) : !dashboard ? (
          <div className="py-12 text-sm text-zinc-400">Dashboard not found.</div>
        ) : dashboard.charts.length === 0 ? (
          <div className="rounded-lg border border-dashed border-zinc-800 bg-zinc-900/30 p-12 text-center">
            <p className="text-sm text-zinc-300">This dashboard has no visuals yet.</p>
            <p className="mt-1 text-xs text-zinc-500">
              Ask a question or write SQL to add your first chart.
            </p>
            <Link
              to={`/d/${dashboardId}/add`}
              className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-zinc-100 px-3.5 py-1.5 text-sm font-medium text-zinc-950 hover:bg-zinc-200"
            >
              <Plus className="h-4 w-4" />
              Add visual
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {dashboard.charts.map((chart) => (
              <div
                key={chart.id}
                className="flex flex-col rounded-lg border border-zinc-800 bg-zinc-900/50 p-5"
              >
                <div className="mb-3 flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-sm font-semibold text-zinc-100">{chart.title}</h2>
                    {chart.explanation && (
                      <p className="mt-1 text-xs text-zinc-400">{chart.explanation}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleRefresh(chart.id)}
                      disabled={refreshingId === chart.id}
                      className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-50"
                      title="Refresh query"
                      aria-label="Refresh chart"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${refreshingId === chart.id ? 'animate-spin' : ''}`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleSql(chart.id)}
                      className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                      title="Toggle SQL"
                      aria-label="Toggle SQL"
                    >
                      <Code className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(chart.id)}
                      className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-red-400"
                      title="Delete chart"
                      aria-label="Delete chart"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <ChartCard
                  chartType={chart.chart_type}
                  data={chart.data}
                  xKey={chart.x_key}
                  yKey={chart.y_key}
                  height={260}
                />

                {openSqlIds[chart.id] && (
                  <pre className="mt-3 overflow-x-auto rounded-md border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs text-zinc-300">
                    {chart.sql_query}
                  </pre>
                )}
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
