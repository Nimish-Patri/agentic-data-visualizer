import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { Code, Eye, LineChart, Save } from 'lucide-react';
import { getChart, getDashboard, getSchema, runQuery, saveChart, sendChat, updateChart } from '../api';
import { dashboardPath, ROUTES } from '../lib/routes';
import { pickChartKeys } from '../lib/format';
import WorkspaceLayout from '../components/layout/WorkspaceLayout';
import ChatPanel from '../components/explorer/ChatPanel';
import PreviewPanel from '../components/explorer/PreviewPanel';
import SqlEditorPane from '../components/explorer/SqlEditorPane';
import ChartTypeSelect from '../components/charts/ChartTypeSelect';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';

const INITIAL_MESSAGE = {
  role: 'assistant',
  content:
    'Ask a question about the loaded dataset to generate and execute a verified SQL query.',
};

export default function Explorer({ user, onSignOut }) {
  const { dashboardId, chartId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const isEditMode = Boolean(chartId);
  const stateChart =
    isEditMode &&
    location.state?.chart &&
    String(location.state.chart.id) === String(chartId) &&
    location.state.chart.dashboard_id === dashboardId
      ? location.state.chart
      : null;

  const [schema, setSchema] = useState(null);
  const [board, setBoard] = useState(null);
  const [loadedBoardId, setLoadedBoardId] = useState(null);
  const [chartError, setChartError] = useState(false);
  const [messages, setMessages] = useState(() =>
    stateChart
      ? [
          {
            role: 'assistant',
            content: `Loaded "${stateChart.title}". Ask a follow-up question to refine the SQL or visual, or edit the SQL directly.`,
          },
        ]
      : [INITIAL_MESSAGE]
  );
  const boardLoading = loadedBoardId !== dashboardId;
  const activeBoard = boardLoading ? null : board;
  const [input, setInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  const [activeTab, setActiveTab] = useState('visual');
  const [title, setTitle] = useState(stateChart?.title || '');
  const [chartType, setChartType] = useState(stateChart?.chart_type || 'line');
  const [xKey, setXKey] = useState(stateChart?.x_key || '');
  const [yKey, setYKey] = useState(stateChart?.y_key || '');
  const [explanation, setExplanation] = useState(stateChart?.explanation || '');
  const [rows, setRows] = useState(stateChart?.data || []);
  const [truncated, setTruncated] = useState(false);
  const [sqlText, setSqlText] = useState(stateChart?.sql_query || '');

  const [sqlRunning, setSqlRunning] = useState(false);
  const [sqlError, setSqlError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    let active = true;
    getDashboard(dashboardId)
      .then((data) => {
        if (!active) return;
        setBoard(data);
        setLoadedBoardId(dashboardId);
      })
      .catch(() => {
        if (!active) return;
        setBoard(null);
        setLoadedBoardId(dashboardId);
      });
    getSchema()
      .then((data) => {
        if (active) setSchema(data);
      })
      .catch(() => {});
    if (isEditMode && !stateChart) {
      getChart(chartId)
        .then((chart) => {
          if (!active) return;
          if (chart.dashboard_id !== dashboardId) {
            setChartError(true);
            return;
          }
          setChartError(false);
          setTitle(chart.title || '');
          setChartType(chart.chart_type || 'line');
          setXKey(chart.x_key || '');
          setYKey(chart.y_key || '');
          setExplanation(chart.explanation || '');
          setRows(chart.data || []);
          setSqlText(chart.sql_query || '');
          setMessages([
            {
              role: 'assistant',
              content: `Loaded "${chart.title}". Ask a follow-up question to refine the SQL or visual, or edit the SQL directly.`,
            },
          ]);
        })
        .catch(() => {
          if (active) setChartError(true);
        });
    }
    return () => {
      active = false;
    };
  }, [dashboardId, chartId, isEditMode, stateChart]);

  async function submitPrompt(text) {
    const content = text.trim();
    if (!content || chatLoading) return;
    const updatedMessages = [...messages, { role: 'user', content }];
    setMessages(updatedMessages);
    setInput('');
    setChatLoading(true);
    setSqlError('');
    setSaveError('');
    try {
      const res = await sendChat(updatedMessages);
      setMessages((prev) => [...prev, { role: 'assistant', content: res.reply }]);
      if (res.chart) {
        setTitle(res.chart.title);
        setChartType(res.chart.chart_type);
        setXKey(res.chart.x_key);
        setYKey(res.chart.y_key);
        setExplanation(res.chart.explanation);
        setRows(res.chart.rows);
        setTruncated(Boolean(res.chart.truncated));
        setSqlText(res.chart.sql_query);
        setActiveTab('visual');
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: err.message || 'Request failed.' },
      ]);
    } finally {
      setChatLoading(false);
    }
  }

  async function handleRunSql() {
    if (!sqlText.trim() || sqlRunning) return;
    setSqlRunning(true);
    setSqlError('');
    setSaveError('');
    try {
      const res = await runQuery(sqlText);
      const nextKeys = pickChartKeys(res.columns, res.rows, xKey, yKey);
      setRows(res.rows);
      setTruncated(Boolean(res.truncated));
      setXKey(nextKeys.xKey);
      setYKey(nextKeys.yKey);
      if (!title.trim()) setTitle('Custom SQL chart');
      setActiveTab('visual');
    } catch (err) {
      setSqlError(err.message);
    } finally {
      setSqlRunning(false);
    }
  }

  async function handleSave() {
    if (!title.trim() || !sqlText.trim() || rows.length === 0 || saving) return;
    setSaving(true);
    setSaveError('');
    const payload = {
      title: title.trim(),
      chart_type: chartType,
      x_key: xKey,
      y_key: yKey,
      sql_query: sqlText.trim(),
      explanation,
      data: rows,
    };
    try {
      if (isEditMode) {
        await updateChart(chartId, payload);
      } else {
        await saveChart(dashboardId, payload);
      }
      navigate(dashboardPath(dashboardId));
    } catch (err) {
      setSaveError(err.message);
      setSaving(false);
    }
  }

  const canSave = rows.length > 0 && Boolean(title.trim()) && Boolean(sqlText.trim()) && !saving;

  if (!boardLoading && (!activeBoard || activeBoard.is_owner === false || (isEditMode && chartError))) {
    const isShared = Boolean(activeBoard && activeBoard.is_owner === false);
    const isMissingChart = Boolean(activeBoard && !isShared && isEditMode && chartError);
    return (
      <WorkspaceLayout
        user={user}
        onSignOut={onSignOut}
        breadcrumbs={[
          { label: 'Dashboards', to: ROUTES.dashboards },
          { label: activeBoard ? activeBoard.title : 'Board', to: activeBoard ? dashboardPath(dashboardId) : ROUTES.dashboards },
          { label: isEditMode ? 'Edit visual' : 'Add visual' },
        ]}
      >
        <main className="mx-auto w-full max-w-4xl px-5 py-12 sm:px-8">
          <EmptyState
            icon={isShared ? Eye : LineChart}
            title={
              isShared
                ? 'View-only dashboard'
                : isMissingChart
                  ? 'Visual not found'
                  : 'Dashboard not found'
            }
            description={
              isShared
                ? 'Only the owner can add or edit visuals on this dashboard.'
                : isMissingChart
                  ? 'This visual may have been deleted or does not belong to this dashboard.'
                  : 'This board may have been deleted or you do not have access to it.'
            }
            action={
              <Link to={isShared || isMissingChart ? dashboardPath(dashboardId) : ROUTES.dashboards}>
                <Button variant="secondary" size="md">
                  {isShared || isMissingChart ? 'Back to dashboard' : 'Back to dashboards'}
                </Button>
              </Link>
            }
          />
        </main>
      </WorkspaceLayout>
    );
  }

  return (
    <WorkspaceLayout
      user={user}
      onSignOut={onSignOut}
      fullHeight
      breadcrumbs={[
        { label: 'Dashboards', to: ROUTES.dashboards },
        { label: activeBoard ? activeBoard.title : 'Board', to: dashboardPath(dashboardId) },
        { label: isEditMode ? 'Edit visual' : 'Add visual' },
      ]}
    >
      <div className="grid flex-1 grid-cols-1 lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_360px]">
        <main className="flex min-w-0 flex-col gap-5 p-5 sm:p-6 lg:min-h-0 lg:overflow-y-auto">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Untitled chart"
              className="font-display h-11 min-w-[200px] flex-1 rounded-lg border border-line bg-surface px-3.5 text-lg font-semibold text-ink placeholder:font-normal placeholder:text-ink-muted/70 transition-colors hover:border-line-strong focus:outline-none focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/25"
            />

            <div className="flex flex-wrap items-center gap-2.5">
              <div
                className="inline-flex h-11 items-center rounded-lg border border-line bg-surface p-1"
                role="tablist"
                aria-label="Workspace view"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'visual'}
                  onClick={() => setActiveTab('visual')}
                  className={`inline-flex h-full cursor-pointer items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors ${
                    activeTab === 'visual'
                      ? 'bg-surface-raised text-accent'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <LineChart className="h-4 w-4" />
                  Visual
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'sql'}
                  onClick={() => setActiveTab('sql')}
                  className={`relative inline-flex h-full cursor-pointer items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors ${
                    activeTab === 'sql'
                      ? 'bg-surface-raised text-accent'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <Code className="h-4 w-4" />
                  SQL
                  {sqlError && (
                    <span className="h-2 w-2 rounded-full bg-danger" aria-hidden="true" />
                  )}
                </button>
              </div>

              <ChartTypeSelect value={chartType} onChange={setChartType} />

              <Button
                variant="primary"
                size="lg"
                onClick={handleSave}
                loading={saving}
                disabled={!canSave}
              >
                {!saving && <Save className="h-4 w-4" />}
                {saving ? 'Saving' : isEditMode ? 'Save changes' : 'Save'}
              </Button>
            </div>
          </div>

          {activeTab === 'visual' ? (
            <PreviewPanel
              chartType={chartType}
              xKey={xKey}
              yKey={yKey}
              rows={rows}
              explanation={explanation}
              truncated={truncated}
              saveError={saveError}
              onOpenSql={() => setActiveTab('sql')}
            />
          ) : (
            <SqlEditorPane
              sql={sqlText}
              onChange={setSqlText}
              onRun={handleRunSql}
              running={sqlRunning}
              error={sqlError}
              tableName={schema?.table}
            />
          )}
        </main>

        <ChatPanel
          schema={schema}
          messages={messages}
          input={input}
          onInputChange={setInput}
          onSend={() => submitPrompt(input)}
          onSelectPrompt={submitPrompt}
          loading={chatLoading}
        />
      </div>
    </WorkspaceLayout>
  );
}
