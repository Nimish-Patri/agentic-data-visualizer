import { useState } from 'react';
import Modal from '../ui/Modal';
import Input from '../ui/Input';
import Button from '../ui/Button';

function DashboardForm({
  initialTitle = '',
  initialDescription = '',
  submitLabel,
  submitting,
  onSubmit,
  onCancel,
}) {
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle || submitting) return;
    await onSubmit(trimmedTitle, description.trim());
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="mb-1.5 block text-xs font-medium text-ink-muted">
          Dashboard name
        </label>
        <Input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Tech Earnings Q4"
          autoFocus
          disabled={submitting}
        />
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-medium text-ink-muted">
          Description <span className="text-ink-muted/60">(optional)</span>
        </label>
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What S&P 500 metrics or tickers does this board track?"
          disabled={submitting}
          className="w-full resize-none rounded-lg border border-line bg-surface-raised px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 transition-colors hover:border-line-strong focus:outline-none focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/25 disabled:opacity-50"
        />
      </div>

      <div className="flex items-center justify-end gap-2.5 pt-2">
        <Button variant="ghost" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          loading={submitting}
          disabled={!title.trim()}
        >
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

export default function DashboardModal({
  open,
  mode = 'create',
  initialTitle = '',
  initialDescription = '',
  submitting = false,
  onSubmit,
  onClose,
}) {
  const isEdit = mode === 'edit';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit dashboard' : 'Create dashboard'}
      description={
        isEdit
          ? 'Update the name or description for this board.'
          : 'Start a new empty board for your S&P 500 SQL visuals.'
      }
    >
      {open && (
        <DashboardForm
          key={`${mode}-${initialTitle}-${initialDescription}`}
          initialTitle={initialTitle}
          initialDescription={initialDescription}
          submitLabel={isEdit ? 'Save changes' : 'Create dashboard'}
          submitting={submitting}
          onSubmit={onSubmit}
          onCancel={onClose}
        />
      )}
    </Modal>
  );
}
