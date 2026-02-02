import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import {
  CheckCircleIcon,
  GearIcon,
  PlusIcon,
  ArrowSquareOutIcon,
} from '@phosphor-icons/react';
import type { IntegrationPublic, IntegrationProvider } from 'shared/types';
import { integrationsApi } from '@/lib/api';

interface IntegrationSelectorProps {
  onSelect: (integration: IntegrationPublic) => void;
  onConfigure: (provider: IntegrationProvider) => void;
  selectedId?: string;
  className?: string;
}

interface IntegrationOption {
  provider: IntegrationProvider;
  name: string;
  description: string;
  logo: string;
  docsUrl: string;
}

const integrationOptions: IntegrationOption[] = [
  {
    provider: 'jira',
    name: 'Jira',
    description: 'Push tickets to Atlassian Jira projects',
    logo: '/images/jira-logo.svg',
    docsUrl: 'https://www.atlassian.com/software/jira',
  },
  {
    provider: 'linear',
    name: 'Linear',
    description: 'Create issues in Linear workspaces',
    logo: '/images/linear-logo.svg',
    docsUrl: 'https://linear.app',
  },
];

export function IntegrationSelector({
  onSelect,
  onConfigure,
  selectedId,
  className,
}: IntegrationSelectorProps) {
  const [integrations, setIntegrations] = useState<IntegrationPublic[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadIntegrations();
  }, []);

  const loadIntegrations = async () => {
    setIsLoading(true);
    try {
      const data = await integrationsApi.list();
      setIntegrations(data);
    } catch (error) {
      console.error('Failed to load integrations:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const getIntegrationForProvider = (provider: IntegrationProvider) => {
    return integrations.find((i) => i.provider === provider);
  };

  return (
    <div className={cn('space-y-base', className)}>
      <div>
        <h2 className="text-base font-medium text-high">Share with Your Team</h2>
        <p className="text-sm text-low mt-half">
          Connect to Jira or Linear to create user stories directly in your backlog.
        </p>
      </div>

      <div className="grid gap-base sm:grid-cols-2">
        {integrationOptions.map((option) => {
          const integration = getIntegrationForProvider(option.provider);
          const isConnected = !!integration;
          const isSelected = integration?.id === selectedId;

          return (
            <div
              key={option.provider}
              className={cn(
                'p-base rounded-sm border transition-all',
                isConnected && isSelected
                  ? 'border-brand bg-brand/5 ring-1 ring-brand'
                  : isConnected
                    ? 'border-success/50 bg-success/5'
                    : 'border-primary bg-secondary'
              )}
            >
              <div className="flex items-start gap-base">
                {/* Logo placeholder - in production would use actual logo */}
                <div className="flex items-center justify-center size-10 rounded-sm bg-panel text-normal font-bold">
                  {option.name[0]}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-half">
                    <h3 className="text-sm font-medium text-high">
                      {option.name}
                    </h3>
                    {isConnected && (
                      <CheckCircleIcon
                        className="size-icon-xs text-success"
                        weight="fill"
                      />
                    )}
                  </div>
                  <p className="text-xs text-low mt-half">
                    {option.description}
                  </p>
                  {isConnected && integration && (
                    <p className="text-xs text-success mt-half">
                      Connected: {integration.project_key}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-half mt-base">
                {isConnected ? (
                  <>
                    <button
                      onClick={() => onSelect(integration!)}
                      className={cn(
                        'flex-1 px-base py-half text-xs rounded-sm border transition-colors',
                        isSelected
                          ? 'border-brand bg-brand text-on-brand'
                          : 'border-primary bg-primary text-normal hover:border-brand/50'
                      )}
                    >
                      {isSelected ? 'Selected' : 'Use this'}
                    </button>
                    <button
                      onClick={() => onConfigure(option.provider)}
                      className="flex items-center justify-center size-7 rounded-sm border border-primary bg-primary text-low hover:text-normal"
                      title="Settings"
                    >
                      <GearIcon className="size-icon-xs" />
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => onConfigure(option.provider)}
                    className="flex items-center gap-half px-base py-half text-xs rounded-sm border border-primary bg-primary text-normal hover:border-brand/50"
                  >
                    <PlusIcon className="size-icon-xs" />
                    Connect
                  </button>
                )}

                <a
                  href={option.docsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center size-7 rounded-sm text-low hover:text-normal"
                  title="Learn more"
                >
                  <ArrowSquareOutIcon className="size-icon-xs" />
                </a>
              </div>
            </div>
          );
        })}
      </div>

      {isLoading && (
        <p className="text-xs text-low text-center">Loading integrations...</p>
      )}
    </div>
  );
}
