import { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAnalysis } from '@/contexts/AnalysisContext';
import { ArrowLeftIcon, SpinnerIcon } from '@phosphor-icons/react';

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
  } = useAnalysis();

  useEffect(() => {
    if (sessionId) {
      loadSession(sessionId);
    }
    return () => {
      clearSession();
    };
  }, [sessionId, loadSession, clearSession]);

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
    <div className="flex flex-col min-h-full">
      {/* Header */}
      <div className="border-b border-primary px-base py-base">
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
              Started{' '}
              {new Date(currentSession.created_at).toLocaleDateString()} •{' '}
              {currentSession.entry_type === 'idea'
                ? 'From idea'
                : currentSession.entry_type === 'brief'
                  ? 'From brief'
                  : 'With codebase'}
            </p>
          </div>
          <div className="flex items-center gap-half">
            <span
              className={`px-half py-0.5 text-xs rounded-sm ${
                currentSession.status === 'complete'
                  ? 'bg-success/20 text-success'
                  : currentSession.status === 'archived'
                    ? 'bg-panel text-low'
                    : 'bg-brand/20 text-brand'
              }`}
            >
              {currentSession.status === 'in_progress'
                ? 'In Progress'
                : currentSession.status}
            </span>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto">
        <div className="max-w-4xl mx-auto px-base py-base">
          {/* Initial Input */}
          <div className="mb-double">
            <h2 className="text-sm font-medium text-normal mb-half">
              Initial Input
            </h2>
            <div className="p-base bg-secondary rounded-sm">
              <p className="text-sm text-normal whitespace-pre-wrap">
                {currentSession.initial_input}
              </p>
            </div>
          </div>

          {/* Messages */}
          {messages.length > 0 && (
            <div className="mb-double">
              <h2 className="text-sm font-medium text-normal mb-half">
                Conversation ({messages.length} messages)
              </h2>
              <div className="space-y-base">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`p-base rounded-sm ${
                      msg.role === 'user'
                        ? 'bg-brand/10 ml-8'
                        : msg.role === 'assistant'
                          ? 'bg-secondary mr-8'
                          : 'bg-panel text-low text-xs'
                    }`}
                  >
                    <div className="flex items-center gap-half mb-half">
                      <span className="text-xs font-medium text-low capitalize">
                        {msg.role}
                      </span>
                      <span className="text-xs text-low">•</span>
                      <span className="text-xs text-low">{msg.phase}</span>
                    </div>
                    <p className="text-sm text-normal whitespace-pre-wrap">
                      {msg.content}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tickets */}
          {tickets.length > 0 && (
            <div className="mb-double">
              <h2 className="text-sm font-medium text-normal mb-half">
                Generated Tickets ({tickets.length})
              </h2>
              <div className="space-y-base">
                {tickets.map((ticket) => (
                  <div
                    key={ticket.id}
                    className="p-base bg-secondary rounded-sm border border-primary"
                  >
                    <div className="flex items-start justify-between gap-base">
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-medium text-high">
                          {ticket.title}
                        </h3>
                        <p className="text-xs text-low mt-half line-clamp-2">
                          {ticket.description}
                        </p>
                      </div>
                      <div className="flex items-center gap-half">
                        <span
                          className={`px-half py-0.5 text-xs rounded-sm ${
                            ticket.priority === 'urgent'
                              ? 'bg-error/20 text-error'
                              : ticket.priority === 'high'
                                ? 'bg-warning/20 text-warning'
                                : ticket.priority === 'medium'
                                  ? 'bg-brand/20 text-brand'
                                  : 'bg-panel text-low'
                          }`}
                        >
                          {ticket.priority}
                        </span>
                        <span
                          className={`px-half py-0.5 text-xs rounded-sm ${
                            ticket.status === 'pushed'
                              ? 'bg-success/20 text-success'
                              : 'bg-panel text-low'
                          }`}
                        >
                          {ticket.status}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Placeholder for chat/analysis */}
          {messages.length === 0 && tickets.length === 0 && (
            <div className="text-center py-double text-low">
              <p>Analysis session loaded. AI interaction coming soon.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
