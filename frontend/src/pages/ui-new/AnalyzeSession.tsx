import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAnalysis } from '@/contexts/AnalysisContext';
import {
  ArrowLeftIcon,
  SpinnerIcon,
  ChatCircleIcon,
  ListChecksIcon,
  ExportIcon,
} from '@phosphor-icons/react';
import { cn } from '@/lib/utils';
import {
  GuidedQuestions,
  defaultFeatureQuestions,
  ChatInterface,
} from '@/components/analysis';
import { TicketList, TicketEditor } from '@/components/tickets';
import type { GeneratedTicket, MessagePhase, TicketPriority } from 'shared/types';

type ViewMode = 'guided' | 'chat' | 'tickets';

export function AnalyzeSession() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const {
    currentSession,
    messages,
    tickets,
    isLoading,
    error,
    loadSession,
    clearSession,
    sendMessage,
    updateTicket,
    deleteTicket,
  } = useAnalysis();

  const [viewMode, setViewMode] = useState<ViewMode>('guided');
  const [editingTicket, setEditingTicket] = useState<GeneratedTicket | null>(null);
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    if (sessionId) {
      loadSession(sessionId);
    }
    return () => {
      clearSession();
    };
  }, [sessionId, loadSession, clearSession]);

  // Auto-switch to chat if there are messages
  useEffect(() => {
    if (messages.length > 0 && viewMode === 'guided') {
      setViewMode('chat');
    }
  }, [messages.length, viewMode]);

  // Auto-switch to tickets if there are tickets
  useEffect(() => {
    if (tickets.length > 0 && viewMode !== 'tickets') {
      setViewMode('tickets');
    }
  }, [tickets.length, viewMode]);

  const handleGuidedComplete = useCallback(
    async (answers: Record<string, string | string[]>) => {
      // Format answers and send as a message
      const formattedAnswers = Object.entries(answers)
        .map(([key, value]) => {
          const question = defaultFeatureQuestions.find((q) => q.id === key);
          const answerText = Array.isArray(value) ? value.join(', ') : value;
          return `**${question?.text || key}**\n${answerText}`;
        })
        .join('\n\n');

      setIsSending(true);
      try {
        await sendMessage(formattedAnswers, 'guided');
        setViewMode('chat');
      } finally {
        setIsSending(false);
      }
    },
    [sendMessage]
  );

  const handleSendMessage = useCallback(
    async (content: string, phase: MessagePhase) => {
      setIsSending(true);
      try {
        await sendMessage(content, phase);
      } finally {
        setIsSending(false);
      }
    },
    [sendMessage]
  );

  const handlePriorityChange = useCallback(
    async (ticketId: string, priority: TicketPriority) => {
      await updateTicket(ticketId, { priority });
    },
    [updateTicket]
  );

  const handleExport = useCallback(
    (format: 'markdown' | 'json') => {
      if (!currentSession) return;

      let content: string;
      let filename: string;
      let mimeType: string;

      if (format === 'markdown') {
        content = generateMarkdownExport(currentSession, messages, tickets);
        filename = `${currentSession.title.replace(/[^a-z0-9]/gi, '-').toLowerCase()}-analysis.md`;
        mimeType = 'text/markdown';
      } else {
        content = JSON.stringify({ session: currentSession, messages, tickets }, null, 2);
        filename = `${currentSession.title.replace(/[^a-z0-9]/gi, '-').toLowerCase()}-analysis.json`;
        mimeType = 'application/json';
      }

      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    },
    [currentSession, messages, tickets]
  );

  if (isLoading && !currentSession) {
    return (
      <div className="flex items-center justify-center min-h-full">
        <SpinnerIcon className="size-icon-lg animate-spin text-brand" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-full gap-base">
        <p className="text-error">{error}</p>
        <button
          onClick={() => navigate('/analyze')}
          className="text-sm text-brand hover:underline"
        >
          Back to Analysis
        </button>
      </div>
    );
  }

  if (!currentSession) {
    return (
      <div className="flex flex-col items-center justify-center min-h-full gap-base">
        <p className="text-low">Session not found</p>
        <button
          onClick={() => navigate('/analyze')}
          className="text-sm text-brand hover:underline"
        >
          Back to Analysis
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="border-b border-primary px-base py-base shrink-0">
        <div className="max-w-4xl mx-auto flex items-center gap-base">
          <button
            onClick={() => navigate('/analyze')}
            className="flex items-center justify-center size-8 rounded-sm hover:bg-secondary text-low hover:text-normal"
          >
            <ArrowLeftIcon className="size-icon-sm" />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-semibold text-high truncate">
              {currentSession.title}
            </h1>
            <p className="text-xs text-low">
              {currentSession.entry_type === 'idea'
                ? 'Feature definition'
                : currentSession.entry_type === 'brief'
                  ? 'From product brief'
                  : 'With technical context'}{' '}
              • {new Date(currentSession.created_at).toLocaleDateString()}
            </p>
          </div>

          {/* View mode tabs */}
          <div className="flex items-center gap-half bg-secondary rounded-sm p-half">
            <ViewModeButton
              icon={ListChecksIcon}
              label="Discovery"
              isActive={viewMode === 'guided'}
              onClick={() => setViewMode('guided')}
            />
            <ViewModeButton
              icon={ChatCircleIcon}
              label="Refine"
              isActive={viewMode === 'chat'}
              onClick={() => setViewMode('chat')}
              badge={messages.length > 0 ? messages.length : undefined}
            />
            <ViewModeButton
              icon={ListChecksIcon}
              label="Stories"
              isActive={viewMode === 'tickets'}
              onClick={() => setViewMode('tickets')}
              badge={tickets.length > 0 ? tickets.length : undefined}
            />
          </div>

          {/* Export button */}
          <button
            onClick={() => handleExport('markdown')}
            className="flex items-center gap-half px-base py-half text-sm text-low hover:text-normal"
            title="Export as Markdown"
          >
            <ExportIcon className="size-icon-sm" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        <div className="h-full max-w-4xl mx-auto">
          {viewMode === 'guided' && (
            <div className="h-full overflow-auto p-base">
              <div className="mb-base p-base bg-secondary rounded-sm">
                <h3 className="text-sm font-medium text-normal mb-half">
                  Problem Statement
                </h3>
                <p className="text-sm text-low whitespace-pre-wrap">
                  {currentSession.initial_input}
                </p>
              </div>
              <GuidedQuestions
                questions={defaultFeatureQuestions}
                onComplete={handleGuidedComplete}
                onSkip={() => setViewMode('chat')}
                isLoading={isSending}
              />
            </div>
          )}

          {viewMode === 'chat' && (
            <ChatInterface
              messages={messages}
              onSendMessage={handleSendMessage}
              phase="freeform"
              isLoading={isSending}
              placeholder="Clarify requirements, explore edge cases, or ask to generate user stories..."
            />
          )}

          {viewMode === 'tickets' && (
            <div className="h-full overflow-auto p-base">
              <TicketList
                tickets={tickets}
                onEdit={setEditingTicket}
                onDelete={deleteTicket}
                onPriorityChange={handlePriorityChange}
                onExport={handleExport}
              />
            </div>
          )}
        </div>
      </div>

      {/* Ticket Editor Modal */}
      {editingTicket && (
        <TicketEditor
          ticket={editingTicket}
          onSave={updateTicket}
          onClose={() => setEditingTicket(null)}
        />
      )}
    </div>
  );
}

interface ViewModeButtonProps {
  icon: typeof ChatCircleIcon;
  label: string;
  isActive: boolean;
  onClick: () => void;
  badge?: number;
}

function ViewModeButton({
  icon: Icon,
  label,
  isActive,
  onClick,
  badge,
}: ViewModeButtonProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex items-center gap-half px-base py-half text-xs rounded-sm transition-colors',
        isActive
          ? 'bg-brand text-on-brand'
          : 'text-low hover:text-normal hover:bg-tertiary'
      )}
    >
      <Icon className="size-icon-xs" />
      {label}
      {badge !== undefined && (
        <span
          className={cn(
            'px-1 py-0.5 text-xs rounded-full min-w-[18px] text-center',
            isActive ? 'bg-on-brand/20' : 'bg-panel'
          )}
        >
          {badge}
        </span>
      )}
    </button>
  );
}

function generateMarkdownExport(
  session: NonNullable<ReturnType<typeof useAnalysis>['currentSession']>,
  messages: ReturnType<typeof useAnalysis>['messages'],
  tickets: ReturnType<typeof useAnalysis>['tickets']
): string {
  const lines: string[] = [];

  lines.push(`# ${session.title}`);
  lines.push('');
  lines.push(`**Created:** ${new Date(session.created_at).toLocaleDateString()}`);
  lines.push(`**Entry Type:** ${session.entry_type}`);
  lines.push(`**Status:** ${session.status}`);
  lines.push('');

  lines.push('## Initial Input');
  lines.push('');
  lines.push(session.initial_input);
  lines.push('');

  if (messages.length > 0) {
    lines.push('## Analysis Conversation');
    lines.push('');
    for (const msg of messages) {
      lines.push(`### ${msg.role.charAt(0).toUpperCase() + msg.role.slice(1)} (${msg.phase})`);
      lines.push('');
      lines.push(msg.content);
      lines.push('');
    }
  }

  if (tickets.length > 0) {
    lines.push('## Generated Tickets');
    lines.push('');
    for (const ticket of tickets) {
      lines.push(`### ${ticket.title}`);
      lines.push('');
      lines.push(`**Priority:** ${ticket.priority}`);
      lines.push(`**Status:** ${ticket.status}`);
      const labels = JSON.parse(ticket.labels || '[]');
      if (labels.length > 0) {
        lines.push(`**Labels:** ${labels.join(', ')}`);
      }
      lines.push('');
      lines.push(ticket.description);
      lines.push('');
    }
  }

  lines.push('---');
  lines.push('');
  lines.push('*Generated by PM Analysis Tool*');

  return lines.join('\n');
}
