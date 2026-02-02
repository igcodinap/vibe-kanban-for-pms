import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  Lightbulb,
  CheckCircle,
  ArrowRight,
  Link as LinkIcon,
} from 'lucide-react';
import type { IntegrationProvider } from 'shared/types';

import NiceModal, { useModal } from '@ebay/nice-modal-react';
import { defineModal, type NoProps } from '@/lib/modals';
import { integrationsApi } from '@/lib/api';

export type OnboardingResult = {
  integrationConfigured: boolean;
  provider?: IntegrationProvider;
};

type OnboardingStep = 'welcome' | 'integration' | 'complete';

const OnboardingDialogImpl = NiceModal.create<NoProps>(() => {
  const modal = useModal();

  const [step, setStep] = useState<OnboardingStep>('welcome');
  const [selectedProvider, setSelectedProvider] =
    useState<IntegrationProvider | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Jira fields
  const [jiraUrl, setJiraUrl] = useState('');
  const [jiraEmail, setJiraEmail] = useState('');
  const [jiraToken, setJiraToken] = useState('');
  const [jiraProjectKey, setJiraProjectKey] = useState('');

  // Linear fields
  const [linearApiKey, setLinearApiKey] = useState('');
  const [linearTeamKey, setLinearTeamKey] = useState('');

  const handleSkip = () => {
    modal.resolve({
      integrationConfigured: false,
    } as OnboardingResult);
  };

  const handleComplete = () => {
    modal.resolve({
      integrationConfigured: selectedProvider !== null,
      provider: selectedProvider || undefined,
    } as OnboardingResult);
  };

  const handleSaveIntegration = async () => {
    if (!selectedProvider) return;

    setIsLoading(true);
    setError(null);

    try {
      let credentials: Record<string, string>;
      let projectKey: string;

      if (selectedProvider === 'jira') {
        if (!jiraUrl || !jiraEmail || !jiraToken || !jiraProjectKey) {
          setError('Please fill in all Jira fields');
          setIsLoading(false);
          return;
        }
        credentials = {
          url: jiraUrl,
          email: jiraEmail,
          token: jiraToken,
        };
        projectKey = jiraProjectKey;
      } else {
        if (!linearApiKey || !linearTeamKey) {
          setError('Please fill in all Linear fields');
          setIsLoading(false);
          return;
        }
        credentials = {
          apiKey: linearApiKey,
        };
        projectKey = linearTeamKey;
      }

      await integrationsApi.create({
        provider: selectedProvider,
        project_key: projectKey,
        credentials: JSON.stringify(credentials),
        field_mappings: {},
      });

      setStep('complete');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save integration');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={modal.visible} uncloseable={true}>
      <DialogContent className="sm:max-w-[600px] space-y-4">
        {step === 'welcome' && (
          <>
            <DialogHeader>
              <div className="flex items-center gap-3">
                <Lightbulb className="h-6 w-6 text-orange-500" />
                <DialogTitle>Welcome to Vibe Kanban</DialogTitle>
              </div>
              <DialogDescription className="text-left pt-2 space-y-3">
                <p>
                  Transform your feature ideas into well-defined user stories,
                  ready to share with your development team.
                </p>
                <ul className="space-y-2 text-sm">
                  <li className="flex items-start gap-2">
                    <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
                    <span>
                      AI-guided discovery to fully understand your feature
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
                    <span>
                      Generate user stories with acceptance criteria
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
                    <span>Push directly to Jira or Linear</span>
                  </li>
                </ul>
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 pt-4">
              <h3 className="text-sm font-medium">
                Want to connect your project management tool now?
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => {
                    setSelectedProvider('jira');
                    setStep('integration');
                  }}
                  className="p-4 border rounded-lg hover:border-orange-500 hover:bg-orange-50 dark:hover:bg-orange-950/20 transition-colors text-left"
                >
                  <div className="font-medium">Jira</div>
                  <div className="text-sm text-muted-foreground">
                    Atlassian's project tracker
                  </div>
                </button>
                <button
                  onClick={() => {
                    setSelectedProvider('linear');
                    setStep('integration');
                  }}
                  className="p-4 border rounded-lg hover:border-orange-500 hover:bg-orange-50 dark:hover:bg-orange-950/20 transition-colors text-left"
                >
                  <div className="font-medium">Linear</div>
                  <div className="text-sm text-muted-foreground">
                    Modern issue tracking
                  </div>
                </button>
              </div>
            </div>

            <DialogFooter className="flex justify-between sm:justify-between">
              <Button variant="ghost" onClick={handleSkip}>
                Skip for now
              </Button>
              <Button onClick={handleSkip}>
                Get Started
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </DialogFooter>
          </>
        )}

        {step === 'integration' && selectedProvider === 'jira' && (
          <>
            <DialogHeader>
              <div className="flex items-center gap-3">
                <LinkIcon className="h-6 w-6 text-blue-500" />
                <DialogTitle>Connect Jira</DialogTitle>
              </div>
              <DialogDescription className="text-left pt-2">
                Enter your Jira credentials to push user stories directly to
                your backlog.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              {error && (
                <div className="p-3 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-600 dark:text-red-400">
                  {error}
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="jira-url">Jira URL</Label>
                <Input
                  id="jira-url"
                  type="url"
                  placeholder="https://your-company.atlassian.net"
                  value={jiraUrl}
                  onChange={(e) => setJiraUrl(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Your Atlassian cloud instance URL
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="jira-email">Email</Label>
                <Input
                  id="jira-email"
                  type="email"
                  placeholder="you@company.com"
                  value={jiraEmail}
                  onChange={(e) => setJiraEmail(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="jira-token">API Token</Label>
                <Input
                  id="jira-token"
                  type="password"
                  placeholder="Your API token"
                  value={jiraToken}
                  onChange={(e) => setJiraToken(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Generate at{' '}
                  <a
                    href="https://id.atlassian.com/manage-profile/security/api-tokens"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-500 hover:underline"
                  >
                    id.atlassian.com
                  </a>
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="jira-project">Project Key</Label>
                <Input
                  id="jira-project"
                  placeholder="PROJ"
                  value={jiraProjectKey}
                  onChange={(e) => setJiraProjectKey(e.target.value.toUpperCase())}
                  className="uppercase"
                />
                <p className="text-xs text-muted-foreground">
                  The key shown in your Jira project (e.g., PROJ-123)
                </p>
              </div>
            </div>

            <DialogFooter className="flex justify-between sm:justify-between">
              <Button variant="ghost" onClick={() => setStep('welcome')}>
                Back
              </Button>
              <Button onClick={handleSaveIntegration} disabled={isLoading}>
                {isLoading ? 'Connecting...' : 'Connect Jira'}
              </Button>
            </DialogFooter>
          </>
        )}

        {step === 'integration' && selectedProvider === 'linear' && (
          <>
            <DialogHeader>
              <div className="flex items-center gap-3">
                <LinkIcon className="h-6 w-6 text-purple-500" />
                <DialogTitle>Connect Linear</DialogTitle>
              </div>
              <DialogDescription className="text-left pt-2">
                Enter your Linear credentials to push user stories directly to
                your backlog.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              {error && (
                <div className="p-3 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-600 dark:text-red-400">
                  {error}
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="linear-api-key">API Key</Label>
                <Input
                  id="linear-api-key"
                  type="password"
                  placeholder="lin_api_xxxxx"
                  value={linearApiKey}
                  onChange={(e) => setLinearApiKey(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Generate at{' '}
                  <a
                    href="https://linear.app/settings/api"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-purple-500 hover:underline"
                  >
                    linear.app/settings/api
                  </a>
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="linear-team">Team Key</Label>
                <Input
                  id="linear-team"
                  placeholder="ENG"
                  value={linearTeamKey}
                  onChange={(e) => setLinearTeamKey(e.target.value.toUpperCase())}
                  className="uppercase"
                />
                <p className="text-xs text-muted-foreground">
                  The team prefix in your issue IDs (e.g., ENG-123)
                </p>
              </div>
            </div>

            <DialogFooter className="flex justify-between sm:justify-between">
              <Button variant="ghost" onClick={() => setStep('welcome')}>
                Back
              </Button>
              <Button onClick={handleSaveIntegration} disabled={isLoading}>
                {isLoading ? 'Connecting...' : 'Connect Linear'}
              </Button>
            </DialogFooter>
          </>
        )}

        {step === 'complete' && (
          <>
            <DialogHeader>
              <div className="flex items-center gap-3">
                <CheckCircle className="h-6 w-6 text-green-500" />
                <DialogTitle>You're all set!</DialogTitle>
              </div>
              <DialogDescription className="text-left pt-2">
                {selectedProvider === 'jira'
                  ? 'Jira is connected. Your user stories will be pushed directly to your Jira backlog.'
                  : 'Linear is connected. Your user stories will be pushed directly to your Linear backlog.'}
              </DialogDescription>
            </DialogHeader>

            <DialogFooter>
              <Button onClick={handleComplete} className="w-full">
                Start Analyzing Features
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
});

export const OnboardingDialog = defineModal<void, OnboardingResult>(
  OnboardingDialogImpl
);
