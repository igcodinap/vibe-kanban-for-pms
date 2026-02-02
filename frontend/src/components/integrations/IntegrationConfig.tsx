import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { XIcon, CheckIcon, TrashIcon, WarningIcon } from '@phosphor-icons/react';
import type {
  IntegrationPublic,
  IntegrationProvider,
  CreateIntegration,
} from 'shared/types';
import { integrationsApi } from '@/lib/api';
import { PrimaryButton } from '@/components/ui-new/primitives/PrimaryButton';

interface IntegrationConfigProps {
  provider: IntegrationProvider;
  existingIntegration?: IntegrationPublic;
  onSave: (integration: IntegrationPublic) => void;
  onDelete?: () => void;
  onClose: () => void;
  className?: string;
}

const providerConfig: Record<
  IntegrationProvider,
  {
    name: string;
    fields: {
      name: string;
      key: string;
      type: 'text' | 'password' | 'url';
      placeholder: string;
      hint?: string;
    }[];
    projectKeyLabel: string;
    projectKeyPlaceholder: string;
    helpUrl: string;
  }
> = {
  jira: {
    name: 'Jira',
    fields: [
      {
        name: 'Jira URL',
        key: 'url',
        type: 'url',
        placeholder: 'https://your-company.atlassian.net',
        hint: 'Your Atlassian cloud URL',
      },
      {
        name: 'Email',
        key: 'email',
        type: 'text',
        placeholder: 'your.email@company.com',
        hint: 'Your Atlassian account email',
      },
      {
        name: 'API Token',
        key: 'token',
        type: 'password',
        placeholder: 'Your API token',
        hint: 'Generate at id.atlassian.com/manage-profile/security/api-tokens',
      },
    ],
    projectKeyLabel: 'Project Key',
    projectKeyPlaceholder: 'PROJ',
    helpUrl:
      'https://support.atlassian.com/atlassian-account/docs/manage-api-tokens-for-your-atlassian-account/',
  },
  linear: {
    name: 'Linear',
    fields: [
      {
        name: 'API Key',
        key: 'apiKey',
        type: 'password',
        placeholder: 'lin_api_xxxxx',
        hint: 'Generate at linear.app/settings/api',
      },
    ],
    projectKeyLabel: 'Team Key',
    projectKeyPlaceholder: 'ENG',
    helpUrl: 'https://developers.linear.app/docs/graphql/working-with-the-graphql-api',
  },
};

export function IntegrationConfig({
  provider,
  existingIntegration,
  onSave,
  onDelete,
  onClose,
  className,
}: IntegrationConfigProps) {
  const config = providerConfig[provider];
  const [projectKey, setProjectKey] = useState(
    existingIntegration?.project_key || ''
  );
  const [credentials, setCredentials] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    // Initialize credentials fields
    const initial: Record<string, string> = {};
    for (const field of config.fields) {
      initial[field.key] = '';
    }
    setCredentials(initial);
  }, [config.fields]);

  const handleSave = async () => {
    if (!projectKey.trim()) {
      setError(`${config.projectKeyLabel} is required`);
      return;
    }

    // Validate all credential fields are filled
    for (const field of config.fields) {
      if (!credentials[field.key]?.trim()) {
        setError(`${field.name} is required`);
        return;
      }
    }

    setIsLoading(true);
    setError(null);

    try {
      const data: CreateIntegration = {
        provider,
        project_key: projectKey.trim(),
        credentials: JSON.stringify(credentials),
        field_mappings: {},
      };

      // Delete existing if updating
      if (existingIntegration) {
        await integrationsApi.delete(existingIntegration.id);
      }

      const integration = await integrationsApi.create(data);
      onSave(integration);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save integration');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!existingIntegration) return;

    setIsLoading(true);
    try {
      await integrationsApi.delete(existingIntegration.id);
      onDelete?.();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to delete integration');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className={cn(
        'fixed inset-0 z-50 flex items-center justify-center bg-black/50',
        className
      )}
    >
      <div className="w-full max-w-md bg-primary rounded-sm border border-primary shadow-lg">
        {/* Header */}
        <div className="flex items-center justify-between p-base border-b border-primary">
          <h2 className="text-base font-medium text-high">
            {existingIntegration ? 'Update' : 'Connect'} {config.name}
          </h2>
          <button
            onClick={onClose}
            className="flex items-center justify-center size-6 rounded-sm hover:bg-secondary text-low hover:text-normal"
          >
            <XIcon className="size-icon-sm" />
          </button>
        </div>

        {/* Content */}
        <div className="p-base space-y-base">
          {error && (
            <div className="p-base bg-error/10 border border-error/20 rounded-sm text-sm text-error">
              {error}
            </div>
          )}

          {/* Project/Team Key */}
          <div className="space-y-half">
            <label className="text-sm font-medium text-normal">
              {config.projectKeyLabel}
            </label>
            <input
              type="text"
              value={projectKey}
              onChange={(e) => setProjectKey(e.target.value.toUpperCase())}
              placeholder={config.projectKeyPlaceholder}
              className="w-full px-base py-half bg-secondary rounded-sm border border-primary text-sm text-normal placeholder:text-low focus:outline-none focus:ring-1 focus:ring-brand uppercase"
              disabled={isLoading}
            />
          </div>

          {/* Credential fields */}
          {config.fields.map((field) => (
            <div key={field.key} className="space-y-half">
              <label className="text-sm font-medium text-normal">
                {field.name}
              </label>
              <input
                type={field.type}
                value={credentials[field.key] || ''}
                onChange={(e) =>
                  setCredentials((prev) => ({
                    ...prev,
                    [field.key]: e.target.value,
                  }))
                }
                placeholder={field.placeholder}
                className="w-full px-base py-half bg-secondary rounded-sm border border-primary text-sm text-normal placeholder:text-low focus:outline-none focus:ring-1 focus:ring-brand"
                disabled={isLoading}
              />
              {field.hint && (
                <p className="text-xs text-low">{field.hint}</p>
              )}
            </div>
          ))}

          {/* Help link */}
          <a
            href={config.helpUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="block text-xs text-brand hover:underline"
          >
            Learn how to get your credentials
          </a>

          {/* Security note */}
          <div className="p-half bg-panel rounded-sm">
            <p className="text-xs text-low">
              <WarningIcon className="inline size-icon-xs mr-half" />
              Credentials are stored locally and encrypted. They are never sent
              to external servers except for the integration provider.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-base border-t border-primary">
          <div>
            {existingIntegration && onDelete && (
              <>
                {showDeleteConfirm ? (
                  <div className="flex items-center gap-half">
                    <span className="text-xs text-error">Are you sure?</span>
                    <button
                      onClick={handleDelete}
                      disabled={isLoading}
                      className="text-xs text-error hover:underline"
                    >
                      Yes, delete
                    </button>
                    <button
                      onClick={() => setShowDeleteConfirm(false)}
                      className="text-xs text-low hover:text-normal"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowDeleteConfirm(true)}
                    disabled={isLoading}
                    className="flex items-center gap-half text-xs text-error hover:underline"
                  >
                    <TrashIcon className="size-icon-xs" />
                    Remove integration
                  </button>
                )}
              </>
            )}
          </div>

          <div className="flex items-center gap-half">
            <button
              onClick={onClose}
              disabled={isLoading}
              className="px-base py-half text-sm text-low hover:text-normal"
            >
              Cancel
            </button>
            <PrimaryButton
              onClick={handleSave}
              disabled={isLoading}
              actionIcon={isLoading ? 'spinner' : CheckIcon}
            >
              {existingIntegration ? 'Update' : 'Connect'}
            </PrimaryButton>
          </div>
        </div>
      </div>
    </div>
  );
}
