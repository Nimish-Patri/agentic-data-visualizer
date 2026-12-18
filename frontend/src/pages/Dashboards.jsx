import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { BarChart3, Check, LogOut, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  createDashboard,
  deleteDashboard,
  listDashboards,
  logout,
  renameDashboard,
} from '../api';

export default function Dashboards({ user, onLoggedOut }) {
  const [dashboards, setDashboards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingTitle, setEditingTitle] = useState('');

  useEffect(() => {
    let active = true;
    listDashboards()
      .then((data) => {
        if (active) setDashboards(data);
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

  async function handleCreate(e) {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title || creating) return;
    setCreating(true);
    setError('');
    try {
      const created = await createDashboard(title);
      setDashboards((prev) => [created, ...prev]);
      setNewTitle('');
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  }

  async function handleRename(id) {
    const title = editingTitle.trim();
    if (!title) return;
    setError('');
    try {
      const updated = await renameDashboard(id, title);
      setDashboards((prev) =>
        prev.map((d) => (d.id === id ? { ...d, title: updated.title } : d))
      );
      setEditingId(null);
      setEditingTitle('');
    } catch (err) {
      setError(err.message);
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

  async function handleSignOut() {
    await logout();
    onLoggedOut();
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800 bg-zinc-900/60">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="h-5 w-5 text-zinc-300" />
            <span className="font-semibold tracking-tight">S&P 500 Analytics</span>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="text-zinc-400">{user.name || user.email}</span>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-xl font-semibold tracking-tight">Dashboards</h1>
          <form onSubmit={handleCreate} className="flex gap-2">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="New dashboard title"
              className="w-60 rounded-md border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-600 focus:outline-none"
              disabled={creating}
            />
            <button
              type="submit"
              disabled={creating || !newTitle.trim()}
              className="inline-flex items-center gap-1.5 rounded-md bg-zinc-100 px-3.5 py-1.5 text-sm font-medium text-zinc-950 hover:bg-zinc-200 disabled:opacity-50 transition-colors"
            >
              <Plus className="h-4 w-4" />
              New dashboard
            </button>
          </form>
        </div>

        {error && (
          <div className="mb-4 rounded-md border border-red-900/60 bg-red-950/40 px-4 py-2.5 text-sm text-red-300">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-12 text-sm text-zinc-500">Loading dashboards...</div>
        ) : dashboards.length === 0 ? (
          <div className="rounded-lg border border-dashed border-zinc-800 bg-zinc-900/30 p-12 text-center">
            <p className="text-sm text-zinc-300">No dashboards yet.</p>
            <p className="mt-1 text-xs text-zinc-500">
              Create your first empty dashboard above to start saving S&P 500 charts.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {dashboards.map((board) => (
              <div
                key={board.id}
                className="flex flex-col justify-between rounded-lg border border-zinc-800 bg-zinc-900/50 p-5"
              >
                <div>
                  {editingId === board.id ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleRename(board.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        autoFocus
                        className="flex-1 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-sm text-zinc-100 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleRename(board.id)}
                        className="rounded p-1 text-zinc-300 hover:bg-zinc-800"
                        aria-label="Save title"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded p-1 text-zinc-400 hover:bg-zinc-800"
                        aria-label="Cancel rename"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <Link
                      to={`/d/${board.id}`}
                      className="block text-base font-medium text-zinc-100 hover:underline"
                    >
                      {board.title}
                    </Link>
                  )}

                  <div className="mt-2 flex items-center gap-3 text-xs text-zinc-500">
                    <span>
                      {board.chart_count} {board.chart_count === 1 ? 'visual' : 'visuals'}
                    </span>
                    <span>Created {new Date(board.created_at).toLocaleDateString()}</span>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-zinc-800/80 pt-3">
                  <Link
                    to={`/d/${board.id}`}
                    className="text-xs font-medium text-zinc-300 hover:text-zinc-100"
                  >
                    Open
                  </Link>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(board.id);
                        setEditingTitle(board.title);
                      }}
                      className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                      aria-label="Rename dashboard"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(board.id)}
                      className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-red-400"
                      aria-label="Delete dashboard"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
