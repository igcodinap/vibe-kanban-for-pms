import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import type { EntryType } from 'shared/types';
import { useAnalysis } from '@/contexts/AnalysisContext';
import {
  EntryPointSelector,
  IdeaInput,
  BriefInput,
  CodebaseInput,
} from '@/components/analysis';
import { ArrowLeftIcon } from '@phosphor-icons/react';

export function AnalyzeLanding() {
  const navigate = useNavigate();
  const { createSession, isLoading } = useAnalysis();
  const [selectedEntry, setSelectedEntry] = useState<EntryType | null>(null);

  const handleCreateSession = useCallback(
    async (input: string, title: string, repoPath?: string) => {
      if (!selectedEntry) return;

      try {
        const session = await createSession({
          title,
          entry_type: selectedEntry,
          initial_input: input,
          repo_path: repoPath,
        });
        navigate(`/analyze/${session.id}`);
      } catch (error) {
        console.error('Failed to create session:', error);
      }
    },
    [selectedEntry, createSession, navigate]
  );

  const handleBack = () => {
    setSelectedEntry(null);
  };

  return (
    <div className="flex flex-col min-h-full">
      {/* Header */}
      <div className="border-b border-primary px-base py-base">
        <div className="max-w-3xl mx-auto">
          {selectedEntry ? (
            <button
              onClick={handleBack}
              className="flex items-center gap-half text-sm text-low hover:text-normal"
            >
              <ArrowLeftIcon className="size-icon-xs" />
              Back to options
            </button>
          ) : (
            <div>
              <h1 className="text-lg font-semibold text-high">
                Product Requirements
              </h1>
              <p className="text-sm text-low mt-half">
                Define features, create user stories, and generate tickets for your development team.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 px-base py-double">
        <div className="max-w-3xl mx-auto">
          {!selectedEntry && (
            <EntryPointSelector
              onSelect={setSelectedEntry}
              selectedType={selectedEntry ?? undefined}
            />
          )}

          {selectedEntry === 'idea' && (
            <IdeaInput onSubmit={handleCreateSession} isLoading={isLoading} />
          )}

          {selectedEntry === 'brief' && (
            <BriefInput onSubmit={handleCreateSession} isLoading={isLoading} />
          )}

          {selectedEntry === 'codebase' && (
            <CodebaseInput
              onSubmit={handleCreateSession}
              isLoading={isLoading}
            />
          )}
        </div>
      </div>
    </div>
  );
}
