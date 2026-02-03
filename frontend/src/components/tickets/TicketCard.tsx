import { cn } from '@/lib/utils';
import {
  PencilSimpleIcon,
  TrashIcon,
  ArrowSquareOutIcon,
  DotsThreeIcon,
  CaretUpIcon,
  CaretDownIcon,
} from '@phosphor-icons/react';
import type { GeneratedTicket, TicketPriority } from 'shared/types';
import {
  DropdownMenu,
  DropdownMenuTriggerButton,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui-new/primitives/Dropdown';

interface TicketCardProps {
  ticket: GeneratedTicket;
  onEdit?: (ticket: GeneratedTicket) => void;
  onDelete?: (ticketId: string) => void;
  onPriorityChange?: (ticketId: string, priority: TicketPriority) => void;
  isSelected?: boolean;
  onSelect?: () => void;
  className?: string;
}

const priorityConfig: Record<
  TicketPriority,
  { label: string; color: string; bg: string }
> = {
  urgent: { label: 'Urgent', color: 'text-error', bg: 'bg-error/20' },
  high: { label: 'High', color: 'text-warning', bg: 'bg-warning/20' },
  medium: { label: 'Medium', color: 'text-brand', bg: 'bg-brand/20' },
  low: { label: 'Low', color: 'text-low', bg: 'bg-panel' },
};

export function TicketCard({
  ticket,
  onEdit,
  onDelete,
  onPriorityChange,
  isSelected,
  onSelect,
  className,
}: TicketCardProps) {
  const priority = priorityConfig[ticket.priority];
  const labels = JSON.parse(ticket.labels || '[]') as string[];

  return (
    <div
      className={cn(
        'p-base rounded-sm border transition-all',
        isSelected
          ? 'border-brand bg-brand/5 ring-1 ring-brand'
          : 'border-primary bg-secondary hover:border-brand/50',
        onSelect && 'cursor-pointer',
        className
      )}
      onClick={onSelect}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-base">
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-medium text-high line-clamp-2">
            {ticket.title}
          </h3>
        </div>

        <div className="flex items-center gap-half shrink-0">
          {/* Priority badge */}
          <span className={cn('px-half py-0.5 text-xs rounded-sm', priority.bg, priority.color)}>
            {priority.label}
          </span>

          {/* Status badge */}
          {ticket.status === 'pushed' && ticket.external_url && (
            <a
              href={ticket.external_url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-half px-half py-0.5 text-xs rounded-sm bg-success/20 text-success hover:bg-success/30"
            >
              Pushed
              <ArrowSquareOutIcon className="size-icon-xs" />
            </a>
          )}

          {/* Actions menu */}
          {(onEdit || onDelete || onPriorityChange) && (
            <DropdownMenu>
              <DropdownMenuTriggerButton
                icon={DotsThreeIcon}
                className="size-6 p-0"
                onClick={(e) => e.stopPropagation()}
              />
              <DropdownMenuContent>
                {onEdit && (
                  <DropdownMenuItem
                    icon={PencilSimpleIcon}
                    onClick={() => onEdit(ticket)}
                  >
                    Edit
                  </DropdownMenuItem>
                )}
                {onPriorityChange && (
                  <>
                    <DropdownMenuItem
                      icon={CaretUpIcon}
                      onClick={() =>
                        onPriorityChange(ticket.id, getHigherPriority(ticket.priority))
                      }
                      disabled={ticket.priority === 'urgent'}
                    >
                      Increase Priority
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      icon={CaretDownIcon}
                      onClick={() =>
                        onPriorityChange(ticket.id, getLowerPriority(ticket.priority))
                      }
                      disabled={ticket.priority === 'low'}
                    >
                      Decrease Priority
                    </DropdownMenuItem>
                  </>
                )}
                {onDelete && (
                  <DropdownMenuItem
                    icon={TrashIcon}
                    onClick={() => onDelete(ticket.id)}
                    className="text-error"
                  >
                    Delete
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {/* Description */}
      <p className="text-xs text-low mt-half line-clamp-2">
        {ticket.description}
      </p>

      {/* Labels */}
      {labels.length > 0 && (
        <div className="flex flex-wrap gap-half mt-base">
          {labels.map((label) => (
            <span
              key={label}
              className="px-half py-0.5 text-xs rounded-sm bg-panel text-low"
            >
              {label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function getHigherPriority(current: TicketPriority): TicketPriority {
  const order: TicketPriority[] = ['low', 'medium', 'high', 'urgent'];
  const index = order.indexOf(current);
  return order[Math.min(index + 1, order.length - 1)];
}

function getLowerPriority(current: TicketPriority): TicketPriority {
  const order: TicketPriority[] = ['low', 'medium', 'high', 'urgent'];
  const index = order.indexOf(current);
  return order[Math.max(index - 1, 0)];
}
