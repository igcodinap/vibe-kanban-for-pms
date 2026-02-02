import { cn } from '@/lib/utils';
import {
  LightbulbIcon,
  FileTextIcon,
  CodeIcon,
} from '@phosphor-icons/react';
import type { EntryType } from 'shared/types';

interface EntryPointOption {
  type: EntryType;
  title: string;
  description: string;
  icon: typeof LightbulbIcon;
}

const entryPointOptions: EntryPointOption[] = [
  {
    type: 'idea',
    title: 'Feature Idea',
    description:
      'Start with a concept or business need. I\'ll guide you through defining user value, scope, and acceptance criteria.',
    icon: LightbulbIcon,
  },
  {
    type: 'brief',
    title: 'Product Brief',
    description:
      'Have a PRD, spec, or stakeholder notes? I\'ll extract requirements, identify gaps, and structure user stories.',
    icon: FileTextIcon,
  },
  {
    type: 'codebase',
    title: 'Technical Context',
    description:
      'Optional: Connect a repository so I can suggest realistic scope based on existing architecture.',
    icon: CodeIcon,
  },
];

interface EntryPointSelectorProps {
  onSelect: (type: EntryType) => void;
  selectedType?: EntryType;
  className?: string;
}

export function EntryPointSelector({
  onSelect,
  selectedType,
  className,
}: EntryPointSelectorProps) {
  return (
    <div className={cn('space-y-base', className)}>
      <div className="space-y-half">
        <h2 className="text-lg font-medium text-high">
          What are you working on?
        </h2>
        <p className="text-sm text-low">
          I'll help you define requirements, create user stories, and generate tickets for your team.
        </p>
      </div>

      <div className="grid gap-base sm:grid-cols-3">
        {entryPointOptions.map((option) => {
          const Icon = option.icon;
          const isSelected = selectedType === option.type;

          return (
            <button
              key={option.type}
              onClick={() => onSelect(option.type)}
              className={cn(
                'flex flex-col items-start gap-base p-base rounded-sm border text-left transition-all',
                'hover:border-brand/50 hover:bg-secondary/50',
                isSelected
                  ? 'border-brand bg-secondary ring-1 ring-brand'
                  : 'border-primary bg-primary'
              )}
            >
              <div
                className={cn(
                  'flex items-center justify-center size-10 rounded-sm',
                  isSelected ? 'bg-brand text-on-brand' : 'bg-secondary text-normal'
                )}
              >
                <Icon className="size-icon-base" weight="duotone" />
              </div>
              <div className="space-y-half">
                <h3 className="text-base font-medium text-high">
                  {option.title}
                </h3>
                <p className="text-sm text-low leading-relaxed">
                  {option.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
