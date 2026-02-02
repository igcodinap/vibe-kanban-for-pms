import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { XIcon, CheckIcon, PlusIcon } from '@phosphor-icons/react';
import type { GeneratedTicket, TicketPriority, UpdateGeneratedTicket } from 'shared/types';
import { PrimaryButton } from '@/components/ui-new/primitives/PrimaryButton';

interface TicketEditorProps {
  ticket: GeneratedTicket | null;
  onSave: (ticketId: string, data: UpdateGeneratedTicket) => Promise<void>;
  onClose: () => void;
  isLoading?: boolean;
  className?: string;
}

const priorityOptions: { value: TicketPriority; label: string }[] = [
  { value: 'urgent', label: 'Urgent' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

export function TicketEditor({
  ticket,
  onSave,
  onClose,
  isLoading,
  className,
}: TicketEditorProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TicketPriority>('medium');
  const [labels, setLabels] = useState<string[]>([]);
  const [newLabel, setNewLabel] = useState('');

  useEffect(() => {
    if (ticket) {
      setTitle(ticket.title);
      setDescription(ticket.description);
      setPriority(ticket.priority);
      setLabels(JSON.parse(ticket.labels || '[]'));
    }
  }, [ticket]);

  const handleSave = async () => {
    if (!ticket || !title.trim()) return;

    await onSave(ticket.id, {
      title: title.trim(),
      description: description.trim(),
      priority,
      labels: JSON.stringify(labels),
    });
    onClose();
  };

  const handleAddLabel = () => {
    if (newLabel.trim() && !labels.includes(newLabel.trim())) {
      setLabels([...labels, newLabel.trim()]);
      setNewLabel('');
    }
  };

  const handleRemoveLabel = (label: string) => {
    setLabels(labels.filter((l) => l !== label));
  };

  const handleLabelKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddLabel();
    }
  };

  if (!ticket) return null;

  return (
    <div
      className={cn(
        'fixed inset-0 z-50 flex items-center justify-center bg-black/50',
        className
      )}
    >
      <div className="w-full max-w-lg bg-primary rounded-sm border border-primary shadow-lg">
        {/* Header */}
        <div className="flex items-center justify-between p-base border-b border-primary">
          <h2 className="text-base font-medium text-high">Edit User Story</h2>
          <button
            onClick={onClose}
            className="flex items-center justify-center size-6 rounded-sm hover:bg-secondary text-low hover:text-normal"
          >
            <XIcon className="size-icon-sm" />
          </button>
        </div>

        {/* Content */}
        <div className="p-base space-y-base">
          {/* Title */}
          <div className="space-y-half">
            <label htmlFor="ticket-title" className="text-sm font-medium text-normal">
              Title
            </label>
            <input
              id="ticket-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-base py-half bg-secondary rounded-sm border border-primary text-sm text-normal focus:outline-none focus:ring-1 focus:ring-brand"
              disabled={isLoading}
            />
          </div>

          {/* Description */}
          <div className="space-y-half">
            <label
              htmlFor="ticket-description"
              className="text-sm font-medium text-normal"
            >
              Description
            </label>
            <textarea
              id="ticket-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={6}
              className="w-full px-base py-base bg-secondary rounded-sm border border-primary text-sm text-normal focus:outline-none focus:ring-1 focus:ring-brand resize-none"
              disabled={isLoading}
            />
          </div>

          {/* Priority */}
          <div className="space-y-half">
            <label className="text-sm font-medium text-normal">Priority</label>
            <div className="flex gap-half">
              {priorityOptions.map((option) => (
                <button
                  key={option.value}
                  onClick={() => setPriority(option.value)}
                  disabled={isLoading}
                  className={cn(
                    'flex-1 px-base py-half text-sm rounded-sm border transition-all',
                    priority === option.value
                      ? 'border-brand bg-brand/10 text-high'
                      : 'border-primary bg-secondary text-low hover:border-brand/50'
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {/* Labels */}
          <div className="space-y-half">
            <label className="text-sm font-medium text-normal">Labels</label>
            <div className="flex flex-wrap gap-half mb-half">
              {labels.map((label) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-half px-half py-0.5 text-xs rounded-sm bg-panel text-normal"
                >
                  {label}
                  <button
                    onClick={() => handleRemoveLabel(label)}
                    className="hover:text-error"
                    disabled={isLoading}
                  >
                    <XIcon className="size-icon-xs" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-half">
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                onKeyDown={handleLabelKeyDown}
                placeholder="Add label..."
                className="flex-1 px-base py-half bg-secondary rounded-sm border border-primary text-sm text-normal placeholder:text-low focus:outline-none focus:ring-1 focus:ring-brand"
                disabled={isLoading}
              />
              <button
                onClick={handleAddLabel}
                disabled={!newLabel.trim() || isLoading}
                className="flex items-center justify-center size-8 rounded-sm bg-secondary border border-primary text-low hover:text-normal disabled:opacity-50"
              >
                <PlusIcon className="size-icon-xs" />
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-half p-base border-t border-primary">
          <button
            onClick={onClose}
            disabled={isLoading}
            className="px-base py-half text-sm text-low hover:text-normal"
          >
            Cancel
          </button>
          <PrimaryButton
            onClick={handleSave}
            disabled={!title.trim() || isLoading}
            actionIcon={isLoading ? 'spinner' : CheckIcon}
          >
            Save Changes
          </PrimaryButton>
        </div>
      </div>
    </div>
  );
}
