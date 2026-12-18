import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ArrowLeft, Database, Loader2, Play, Save, Send } from 'lucide-react';
import { getSchema, runQuery, saveChart, sendChat } from '../api';
import ChartCard from '../components/ChartCard';

function pickKeys(columns, rows, prevX, prevY) {
  if (!columns || columns.length === 0) return { xKey: '', yKey: '' };
  const xKey = columns.includes(prevX) ? prevX : columns[0];
  let yKey = columns.includes(prevY) ? prevY : '';
  if (!yKey) {
    const firstNumeric = columns.find(
      (col) => col !== xKey && rows.length > 0 && typeof rows[0][col] === 'number'
    );
    yKey = firstNumeric || columns[columns.length - 1];
  }
  return { xKey, yKey };
}

export default function Explorer() {
  const { dashboardId } = useParams();
  const navigate = useNavigate();

  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        'Ask a question about the S&P 500 dataset, for example: "Monthly average closing price for AAPL" or "Top 10 tickers by total volume in 2017".',
    },
  ]);
  const [input, setInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  const [schema, setSchema] = useState(null);
  const [showSchema, setShowSchema] = useState(false);

  const [title, setTitle] = useState('');
  const [chartType, setChartType] = useState('line');
  const [xKey, setXKey] = useState('');
  const [yKey, setYKey] = useState('');
  const [explanation, setExplanation] = useState('');
  const [rows, setRows] = useState([]);
  const [truncated, setTruncated] = useState(false);
  const [sqlText, setSqlText] = useState('');

  const [sqlRunning, setSqlRunning] = useState(false);
  const [sqlError, setSqlError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    let active = true;
    getSchema()
      .then((data) => {
        if (active) setSchema(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function handleSend(e) {
    e.preventDefault();
    const content = input.trim();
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
      const nextKeys = pickKeys(res.columns, res.rows, xKey, yKey);
      setRows(res.rows);
      setTruncated(Boolean(res.truncated));
      setXKey(nextKeys.xKey);
      setYKey(nextKeys.yKey);
      if (!title.trim()) setTitle('Custom SQL chart');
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
    try {
      await saveChart(dashboardId, {
        title: title.trim(),
        chart_type: chartType,
        x_key: xKey,
        y_key: yKey,
        sql_query: sqlText.trim(),
        explanation,
        data: rows,
      });
      navigate(`/d/${dashboardId}`);
    } catch (err) {
      setSaveError(err.message);
      setSaving(false);
    }
  }

  return (
    <div className="flex h-screen bg-zinc-950 text-zinc-100">
      <aside className="flex w-1/3 min-w-[320px] flex-col border-r border-zinc-800 bg-zinc-900/50">
        <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3.5">
          <Link
            to={`/d/${dashboardId}`}
            className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-zinc-100"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to dashboard
          </Link>
          <button
            type="button"
            onClick={() => setShowSchema((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 px-2.5 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
          >
            <Database className="h-3.5 w-3.5" />
            Schema
          </button>
        </div>

        {showSchema && schema && (
          <div className="border-b border-zinc-800 bg-zinc-950/70 px-4 py-3 text-xs text-zinc-400">
            <div className="font-medium text-zinc-200">Table: {schema.table}</div>
            <div className="mt-1 font-mono text-[11px] text-zinc-300">
              {schema.columns.map((c) => c.name).join(', ')}
            </div>
            <div className="mt-1.5 text-zinc-500">
              {schema.row_count.toLocaleString()} rows · {schema.ticker_count} tickers ·{' '}
              {schema.min_date} to {schema.max_date}
            </div>
          </div>
        )}

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-md px-3 py-2 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-zinc-100 text-zinc-950'
                    : 'border border-zinc-800 bg-zinc-900 text-zinc-200'
                }`}
              >
                {msg.content}
              </div>
            </div>
          ))}
          {chatLoading && (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2 rounded-md border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Drafting and running SQL...
              </div>
            </div>
          )}
        </div>

        <form onSubmit={handleSend} className="flex gap-2 border-t border-zinc-800 p-4">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask for an S&P 500 chart..."
            className="flex-1 rounded-md border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-600 focus:outline-none"
            disabled={chatLoading}
          />
          <button
            type="submit"
            disabled={chatLoading || !input.trim()}
            className="rounded-md bg-zinc-100 px-3 py-2 text-zinc-950 hover:bg-zinc-200 disabled:opacity-50"
            aria-label="Send prompt"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </aside>

      <main className="flex flex-1 flex-col gap-5 overflow-y-auto p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Chart title"
            className="min-w-[240px] flex-1 rounded-md border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-sm font-medium text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-600 focus:outline-none"
          />

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-md border border-zinc-800 bg-zinc-900 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setChartType('line')}
                className={`rounded px-2.5 py-1 font-medium ${
                  chartType === 'line' ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Line
              </button>
              <button
                type="button"
                onClick={() => setChartType('bar')}
                className={`rounded px-2.5 py-1 font-medium ${
                  chartType === 'bar' ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Bar
              </button>
            </div>

            <button
              type="button"
              onClick={handleSave}
              disabled={saving || rows.length === 0 || !title.trim() || !sqlText.trim()}
              className="inline-flex items-center gap-1.5 rounded-md bg-zinc-100 px-3.5 py-1.5 text-sm font-medium text-zinc-950 hover:bg-zinc-200 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save to dashboard'}
            </button>
          </div>
        </div>

        {saveError && (
          <div className="rounded-md border border-red-900/60 bg-red-950/40 px-4 py-2 text-sm text-red-300">
            {saveError}
          </div>
        )}

        {truncated && (
          <div className="rounded-md border border-amber-900/60 bg-amber-950/30 px-4 py-2 text-xs text-amber-300">
            Result exceeded 200 rows and was truncated. Add aggregation or a LIMIT clause to refine the chart.
          </div>
        )}

        <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-5">
          <ChartCard
            chartType={chartType}
            data={rows}
            xKey={xKey}
            yKey={yKey}
            height={340}
          />
          {xKey && yKey && rows.length > 0 && (
            <div className="mt-3 flex items-center justify-between text-xs text-zinc-500">
              <span>
                X: <code className="text-zinc-300">{xKey}</code> · Y:{' '}
                <code className="text-zinc-300">{yKey}</code>
              </span>
              <span>{rows.length} rows</span>
            </div>
          )}
        </div>

        <div className="flex flex-col rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-400">SQL Query (read-only)</span>
            <button
              type="button"
              onClick={handleRunSql}
              disabled={sqlRunning || !sqlText.trim()}
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-900 px-3 py-1 text-xs font-medium text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
            >
              <Play className="h-3 w-3" />
              {sqlRunning ? 'Running...' : 'Run SQL'}
            </button>
          </div>
          <textarea
            value={sqlText}
            onChange={(e) => setSqlText(e.target.value)}
            rows={5}
            spellCheck={false}
            placeholder="SELECT substr(date, 1, 7) AS month, ROUND(AVG(close), 2) AS avg_close FROM prices WHERE ticker = 'AAPL' GROUP BY month ORDER BY month LIMIT 60"
            className="w-full rounded-md border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs text-zinc-200 placeholder:text-zinc-600 focus:border-zinc-600 focus:outline-none"
          />
          {sqlError && (
            <div className="mt-2 rounded-md border border-red-900/60 bg-red-950/40 px-3 py-2 text-xs text-red-300">
              {sqlError}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
