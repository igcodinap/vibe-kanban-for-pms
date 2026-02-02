import { useState } from 'react';
import { cn } from '@/lib/utils';
import {
  ArrowRightIcon,
  CodeIcon,
  FolderOpenIcon,
  CheckCircleIcon,
} from '@phosphor-icons/react';
import { PrimaryButton } from '@/components/ui-new/primitives/PrimaryButton';

interface CodebaseInputProps {
  onSubmit: (idea: string, title: string, repoPath?: string) => void;
  isLoading?: boolean;
  className?: string;
}

export function CodebaseInput({
  onSubmit,
  isLoading,
  className,
}: CodebaseInputProps) {
  const [idea, setIdea] = useState('');
  const [title, setTitle] = useState('');
  const [repoPath, setRepoPath] = useState('');
  const [isValidPath, setIsValidPath] = useState<boolean | null>(null);

  const handleSubmit = () => {
    if (!idea.trim()) return;
    const sessionTitle = title.trim() || 'Codebase Analysis';
    onSubmit(idea.trim(), sessionTitle, repoPath.trim() || undefined);
  };

  const handlePathChange = (value: string) => {
    setRepoPath(value);
    // Basic validation: check if path looks reasonable
    if (value.trim()) {
      const isValid =
        value.startsWith('/') ||
        value.startsWith('~') ||
        value.startsWith('./');
      setIsValidPath(isValid);
    } else {
      setIsValidPath(null);
    }
  };

  return (
    <div className={cn('space-y-base', className)}>
      <div className="flex items-center gap-half text-brand">
        <CodeIcon className="size-icon-base" weight="duotone" />
        <span className="text-sm font-medium">
          Analysis with codebase context
        </span>
      </div>

      <div className="space-y-base">
        <div className="space-y-half">
          <label
            htmlFor="session-title"
            className="text-sm font-medium text-normal"
          >
            Session Title (optional)
          </label>
          <input
            id="session-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Auth System Enhancement"
            className="w-full px-base py-half bg-secondary rounded-sm border border-primary text-base text-normal placeholder:text-low focus:outline-none focus:ring-1 focus:ring-brand"
            disabled={isLoading}
          />
        </div>

        <div className="space-y-half">
          <label
            htmlFor="repo-path"
            className="text-sm font-medium text-normal"
          >
            Repository Path (optional)
          </label>
          <div className="relative">
            <FolderOpenIcon className="absolute left-base top-1/2 -translate-y-1/2 size-icon-sm text-low" />
            <input
              id="repo-path"
              type="text"
              value={repoPath}
              onChange={(e) => handlePathChange(e.target.value)}
              placeholder="/path/to/your/repository"
              className={cn(
                'w-full pl-10 pr-base py-half bg-secondary rounded-sm border text-base text-normal placeholder:text-low focus:outline-none focus:ring-1 focus:ring-brand',
                isValidPath === false
                  ? 'border-error'
                  : isValidPath === true
                    ? 'border-success'
                    : 'border-primary'
              )}
              disabled={isLoading}
            />
            {isValidPath === true && (
              <CheckCircleIcon className="absolute right-base top-1/2 -translate-y-1/2 size-icon-sm text-success" />
            )}
          </div>
          <p className="text-xs text-low">
            Point to a local repository to include technical context in the
            analysis. This is optional.
          </p>
        </div>

        <div className="space-y-half">
          <label
            htmlFor="idea-input"
            className="text-sm font-medium text-normal"
          >
            What do you want to analyze?
          </label>
          <textarea
            id="idea-input"
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
            placeholder="Describe the feature or enhancement you're considering. I'll reference the connected codebase to provide technical context..."
            rows={6}
            className="w-full px-base py-base bg-secondary rounded-sm border border-primary text-base text-normal placeholder:text-low focus:outline-none focus:ring-1 focus:ring-brand resize-none"
            disabled={isLoading}
          />
        </div>

        <div className="p-base bg-panel rounded-sm border border-primary">
          <p className="text-xs text-low">
            <strong className="text-normal">Note:</strong> Technical suggestions
            from codebase analysis are AI-generated and should be reviewed by
            your development team. Use them as discussion starters, not final
            specifications.
          </p>
        </div>

        <div className="flex justify-end">
          <PrimaryButton
            onClick={handleSubmit}
            disabled={!idea.trim() || isLoading}
            actionIcon={isLoading ? 'spinner' : ArrowRightIcon}
          >
            {isLoading ? 'Starting analysis...' : 'Start Analysis'}
          </PrimaryButton>
        </div>
      </div>
    </div>
  );
}
