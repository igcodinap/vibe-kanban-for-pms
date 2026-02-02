import { useState } from 'react';
import { cn } from '@/lib/utils';
import { ArrowRightIcon, LightbulbIcon } from '@phosphor-icons/react';
import { PrimaryButton } from '@/components/ui-new/primitives/PrimaryButton';

interface IdeaInputProps {
  onSubmit: (idea: string, title: string) => void;
  isLoading?: boolean;
  className?: string;
}

export function IdeaInput({ onSubmit, isLoading, className }: IdeaInputProps) {
  const [idea, setIdea] = useState('');
  const [title, setTitle] = useState('');

  const handleSubmit = () => {
    if (!idea.trim()) return;
    const sessionTitle = title.trim() || generateTitle(idea);
    onSubmit(idea.trim(), sessionTitle);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && e.metaKey && !isLoading && idea.trim()) {
      handleSubmit();
    }
  };

  return (
    <div className={cn('space-y-base', className)}>
      <div className="flex items-center gap-half text-brand">
        <LightbulbIcon className="size-icon-base" weight="duotone" />
        <span className="text-sm font-medium">Define a new feature or initiative</span>
      </div>

      <div className="space-y-base">
        <div className="space-y-half">
          <label htmlFor="session-title" className="text-sm font-medium text-normal">
            Initiative Name (optional)
          </label>
          <input
            id="session-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Customer Onboarding Improvements"
            className="w-full px-base py-half bg-secondary rounded-sm border border-primary text-base text-normal placeholder:text-low focus:outline-none focus:ring-1 focus:ring-brand"
            disabled={isLoading}
          />
        </div>

        <div className="space-y-half">
          <label htmlFor="idea-input" className="text-sm font-medium text-normal">
            What business problem are you solving?
          </label>
          <textarea
            id="idea-input"
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Describe the user need, business goal, or problem you want to address. I'll help you clarify scope, define acceptance criteria, and break it into actionable tickets..."
            rows={6}
            className="w-full px-base py-base bg-secondary rounded-sm border border-primary text-base text-normal placeholder:text-low focus:outline-none focus:ring-1 focus:ring-brand resize-none"
            disabled={isLoading}
          />
          <p className="text-xs text-low">
            Press Cmd+Enter to submit, or click the button below.
          </p>
        </div>

        <div className="flex justify-end">
          <PrimaryButton
            onClick={handleSubmit}
            disabled={!idea.trim() || isLoading}
            actionIcon={isLoading ? 'spinner' : ArrowRightIcon}
          >
            {isLoading ? 'Starting...' : 'Define Requirements'}
          </PrimaryButton>
        </div>
      </div>
    </div>
  );
}

function generateTitle(idea: string): string {
  // Take first sentence or first 50 characters
  const firstSentence = idea.split(/[.!?\n]/)[0];
  if (firstSentence.length <= 50) {
    return firstSentence.trim();
  }
  return firstSentence.slice(0, 47).trim() + '...';
}
