import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import {
  XIcon,
  CheckCircleIcon,
  WarningCircleIcon,
  SpinnerIcon,
  UploadSimpleIcon,
} from '@phosphor-icons/react';
import type { GeneratedTicket, IntegrationPublic, IntegrationProvider } from 'shared/types';
import { IntegrationSelector } from './IntegrationSelector';
import { IntegrationConfig } from './IntegrationConfig';
import { PrimaryButton } from '@/components/ui-new/primitives/PrimaryButton';

interface PushToIntegrationProps {
  tickets: GeneratedTicket[];
  onPushComplete: (
    results: { ticketId: string; success: boolean; externalUrl?: string }[]
  ) => void;
  onClose: () => void;
  className?: string;
}

type PushStatus = 'idle' | 'pushing' | 'complete';

interface TicketPushState {
  ticketId: string;
  status: 'pending' | 'pushing' | 'success' | 'error';
  error?: string;
  externalUrl?: string;
}

export function PushToIntegration({
  tickets,
  onPushComplete,
  onClose,
  className,
}: PushToIntegrationProps) {
  const [selectedIntegration, setSelectedIntegration] =
    useState<IntegrationPublic | null>(null);
  const [configuringProvider, setConfiguringProvider] =
    useState<IntegrationProvider | null>(null);
  const [pushStatus, setPushStatus] = useState<PushStatus>('idle');
  const [ticketStates, setTicketStates] = useState<TicketPushState[]>([]);

  useEffect(() => {
    setTicketStates(
      tickets.map((t) => ({ ticketId: t.id, status: 'pending' }))
    );
  }, [tickets]);

  const handlePush = async () => {
    if (!selectedIntegration) return;

    setPushStatus('pushing');

    // Simulate pushing tickets one by one
    // In production, this would call the actual integration API
    const results: { ticketId: string; success: boolean; externalUrl?: string }[] = [];

    for (let i = 0; i < tickets.length; i++) {
      const ticket = tickets[i];

      // Update state to show pushing
      setTicketStates((prev) =>
        prev.map((ts) =>
          ts.ticketId === ticket.id ? { ...ts, status: 'pushing' } : ts
        )
      );

      // Simulate API call delay
      await new Promise((resolve) => setTimeout(resolve, 500 + Math.random() * 500));

      // Simulate success (in production, would make actual API call)
      const success = Math.random() > 0.1; // 90% success rate for demo
      const externalUrl = success
        ? selectedIntegration.provider === 'jira'
          ? `https://your-company.atlassian.net/browse/${selectedIntegration.project_key}-${1000 + i}`
          : `https://linear.app/team/${selectedIntegration.project_key}/issue/${selectedIntegration.project_key}-${1000 + i}`
        : undefined;

      setTicketStates((prev) =>
        prev.map((ts) =>
          ts.ticketId === ticket.id
            ? {
                ...ts,
                status: success ? 'success' : 'error',
                externalUrl,
                error: success ? undefined : 'Failed to push ticket',
              }
            : ts
        )
      );

      results.push({ ticketId: ticket.id, success, externalUrl });
    }

    setPushStatus('complete');
    onPushComplete(results);
  };

  const successCount = ticketStates.filter((ts) => ts.status === 'success').length;
  const errorCount = ticketStates.filter((ts) => ts.status === 'error').length;

  return (
    <div
      className={cn(
        'fixed inset-0 z-50 flex items-center justify-center bg-black/50',
        className
      )}
    >
      <div className="w-full max-w-lg bg-primary rounded-sm border border-primary shadow-lg max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-base border-b border-primary shrink-0">
          <h2 className="text-base font-medium text-high">
            Create {tickets.length} User Stor{tickets.length !== 1 ? 'ies' : 'y'} in
            Backlog
          </h2>
          <button
            onClick={onClose}
            className="flex items-center justify-center size-6 rounded-sm hover:bg-secondary text-low hover:text-normal"
          >
            <XIcon className="size-icon-sm" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto p-base">
          {pushStatus === 'idle' && (
            <IntegrationSelector
              onSelect={setSelectedIntegration}
              onConfigure={setConfiguringProvider}
              selectedId={selectedIntegration?.id}
            />
          )}

          {(pushStatus === 'pushing' || pushStatus === 'complete') && (
            <div className="space-y-base">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-normal">
                  Push Progress
                </h3>
                {pushStatus === 'complete' && (
                  <span className="text-xs text-low">
                    {successCount} succeeded, {errorCount} failed
                  </span>
                )}
              </div>

              <div className="space-y-half">
                {tickets.map((ticket) => {
                  const state = ticketStates.find(
                    (ts) => ts.ticketId === ticket.id
                  );
                  return (
                    <div
                      key={ticket.id}
                      className="flex items-center gap-base p-half bg-secondary rounded-sm"
                    >
                      <div className="shrink-0">
                        {state?.status === 'pending' && (
                          <div className="size-icon-sm rounded-full bg-panel" />
                        )}
                        {state?.status === 'pushing' && (
                          <SpinnerIcon className="size-icon-sm animate-spin text-brand" />
                        )}
                        {state?.status === 'success' && (
                          <CheckCircleIcon
                            className="size-icon-sm text-success"
                            weight="fill"
                          />
                        )}
                        {state?.status === 'error' && (
                          <WarningCircleIcon
                            className="size-icon-sm text-error"
                            weight="fill"
                          />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-normal truncate">
                          {ticket.title}
                        </p>
                        {state?.externalUrl && (
                          <a
                            href={state.externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-brand hover:underline"
                          >
                            View in {selectedIntegration?.provider}
                          </a>
                        )}
                        {state?.error && (
                          <p className="text-xs text-error">{state.error}</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-half p-base border-t border-primary shrink-0">
          {pushStatus === 'complete' ? (
            <PrimaryButton onClick={onClose}>Done</PrimaryButton>
          ) : (
            <>
              <button
                onClick={onClose}
                disabled={pushStatus === 'pushing'}
                className="px-base py-half text-sm text-low hover:text-normal disabled:opacity-50"
              >
                Cancel
              </button>
              <PrimaryButton
                onClick={handlePush}
                disabled={!selectedIntegration || pushStatus === 'pushing'}
                actionIcon={
                  pushStatus === 'pushing' ? 'spinner' : UploadSimpleIcon
                }
              >
                {pushStatus === 'pushing'
                  ? 'Pushing...'
                  : `Push to ${selectedIntegration?.provider || 'Integration'}`}
              </PrimaryButton>
            </>
          )}
        </div>
      </div>

      {/* Integration Config Modal */}
      {configuringProvider && (
        <IntegrationConfig
          provider={configuringProvider}
          onSave={(integration) => {
            setSelectedIntegration(integration);
            setConfiguringProvider(null);
          }}
          onClose={() => setConfiguringProvider(null)}
        />
      )}
    </div>
  );
}
