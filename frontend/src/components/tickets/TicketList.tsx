import { useState } from 'react';
import { cn } from '@/lib/utils';
import {
  PlusIcon,
  UploadSimpleIcon,
  DownloadSimpleIcon,
} from '@phosphor-icons/react';
import type { GeneratedTicket, TicketPriority } from 'shared/types';
import { TicketCard } from './TicketCard';
import { PrimaryButton } from '@/components/ui-new/primitives/PrimaryButton';
import { PushToIntegration } from '@/components/integrations';

interface TicketListProps {
  tickets: GeneratedTicket[];
  onEdit?: (ticket: GeneratedTicket) => void;
  onDelete?: (ticketId: string) => void;
  onPriorityChange?: (ticketId: string, priority: TicketPriority) => void;
  onAddTicket?: () => void;
  onTicketsPushed?: (
    results: { ticketId: string; success: boolean; externalUrl?: string }[]
  ) => void;
  onExport?: (format: 'markdown' | 'json') => void;
  className?: string;
}

export function TicketList({
  tickets,
  onEdit,
  onDelete,
  onPriorityChange,
  onAddTicket,
  onTicketsPushed,
  onExport,
  className,
}: TicketListProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showPushModal, setShowPushModal] = useState(false);

  const handleSelect = (ticketId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(ticketId)) {
        next.delete(ticketId);
      } else {
        next.add(ticketId);
      }
      return next;
    });
  };

  const handleSelectAll = () => {
    if (selectedIds.size === tickets.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(tickets.map((t) => t.id)));
    }
  };

  const draftTickets = tickets.filter((t) => t.status === 'draft');
  const pushedTickets = tickets.filter((t) => t.status === 'pushed');

  const selectedCount = selectedIds.size;
  const allSelected = selectedIds.size === tickets.length && tickets.length > 0;

  return (
    <div className={cn('space-y-base', className)}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-base">
          <h2 className="text-base font-medium text-high">
            User Stories & Tasks ({tickets.length})
          </h2>
          {tickets.length > 0 && (
            <button
              onClick={handleSelectAll}
              className="text-xs text-low hover:text-normal"
            >
              {allSelected ? 'Deselect all' : 'Select all'}
            </button>
          )}
        </div>

        <div className="flex items-center gap-half">
          {selectedCount > 0 && (
            <PrimaryButton
              variant="secondary"
              onClick={() => setShowPushModal(true)}
              actionIcon={UploadSimpleIcon}
            >
              Push {selectedCount} to Jira/Linear
            </PrimaryButton>
          )}

          {onExport && tickets.length > 0 && (
            <button
              onClick={() => onExport('markdown')}
              className="flex items-center gap-half px-base py-half text-sm text-low hover:text-normal"
            >
              <DownloadSimpleIcon className="size-icon-xs" />
              Export
            </button>
          )}

          {onAddTicket && (
            <button
              onClick={onAddTicket}
              className="flex items-center gap-half px-base py-half text-sm text-brand hover:text-brand-hover"
            >
              <PlusIcon className="size-icon-xs" />
              Add Story
            </button>
          )}
        </div>
      </div>

      {/* Empty state */}
      {tickets.length === 0 && (
        <div className="text-center py-double border border-dashed border-primary rounded-sm">
          <p className="text-sm text-low">
            No user stories yet. Complete the requirements discovery to generate
            stories and acceptance criteria.
          </p>
        </div>
      )}

      {/* Draft tickets */}
      {draftTickets.length > 0 && (
        <div className="space-y-half">
          <h3 className="text-xs font-medium text-low uppercase tracking-wide">
            Draft ({draftTickets.length})
          </h3>
          <div className="space-y-half">
            {draftTickets.map((ticket) => (
              <TicketCard
                key={ticket.id}
                ticket={ticket}
                onEdit={onEdit}
                onDelete={onDelete}
                onPriorityChange={onPriorityChange}
                isSelected={selectedIds.has(ticket.id)}
                onSelect={() => handleSelect(ticket.id)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Pushed tickets */}
      {pushedTickets.length > 0 && (
        <div className="space-y-half">
          <h3 className="text-xs font-medium text-low uppercase tracking-wide">
            Pushed ({pushedTickets.length})
          </h3>
          <div className="space-y-half">
            {pushedTickets.map((ticket) => (
              <TicketCard
                key={ticket.id}
                ticket={ticket}
                onEdit={onEdit}
                isSelected={selectedIds.has(ticket.id)}
                onSelect={() => handleSelect(ticket.id)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Push to Integration Modal */}
      {showPushModal && (
        <PushToIntegration
          tickets={tickets.filter((t) => selectedIds.has(t.id))}
          onPushComplete={(results) => {
            setSelectedIds(new Set());
            onTicketsPushed?.(results);
          }}
          onClose={() => setShowPushModal(false)}
        />
      )}
    </div>
  );
}
