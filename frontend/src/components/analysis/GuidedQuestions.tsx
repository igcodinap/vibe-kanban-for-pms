import { useState, useCallback } from 'react';
import { cn } from '@/lib/utils';
import {
  ArrowRightIcon,
  ArrowLeftIcon,
  CheckIcon,
} from '@phosphor-icons/react';
import { QuestionCard, type Question } from './QuestionCard';
import { PrimaryButton } from '@/components/ui-new/primitives/PrimaryButton';

interface GuidedQuestionsProps {
  questions: Question[];
  onComplete: (answers: Record<string, string | string[]>) => void;
  onSkip?: () => void;
  isLoading?: boolean;
  className?: string;
}

export function GuidedQuestions({
  questions,
  onComplete,
  onSkip,
  isLoading,
  className,
}: GuidedQuestionsProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});

  const currentQuestion = questions[currentIndex];
  const isLastQuestion = currentIndex === questions.length - 1;
  const hasCurrentAnswer = answers[currentQuestion?.id];

  const handleAnswer = useCallback(
    (answer: string | string[]) => {
      setAnswers((prev) => ({
        ...prev,
        [currentQuestion.id]: answer,
      }));
    },
    [currentQuestion?.id]
  );

  const handleNext = () => {
    if (isLastQuestion) {
      onComplete(answers);
    } else {
      setCurrentIndex((prev) => prev + 1);
    }
  };

  const handleBack = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  };

  const answeredCount = Object.keys(answers).filter(
    (key) => answers[key] && (Array.isArray(answers[key]) ? (answers[key] as string[]).length > 0 : true)
  ).length;

  const progress = (answeredCount / questions.length) * 100;

  return (
    <div className={cn('space-y-base', className)}>
      {/* Progress */}
      <div className="space-y-half">
        <div className="flex items-center justify-between text-xs text-low">
          <span>Requirements Discovery</span>
          <span>
            {answeredCount} of {questions.length} defined
          </span>
        </div>
        <div className="h-1 bg-secondary rounded-full overflow-hidden">
          <div
            className="h-full bg-brand transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Questions */}
      <div className="space-y-base">
        {questions.map((question, index) => (
          <QuestionCard
            key={question.id}
            question={question}
            answer={answers[question.id]}
            isActive={index === currentIndex}
            isAnswered={!!answers[question.id]}
            questionNumber={index + 1}
            totalQuestions={questions.length}
            onAnswer={handleAnswer}
          />
        ))}
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between pt-base border-t border-primary">
        <div className="flex items-center gap-half">
          <button
            onClick={handleBack}
            disabled={currentIndex === 0}
            className="flex items-center gap-half px-base py-half text-sm text-low hover:text-normal disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ArrowLeftIcon className="size-icon-xs" />
            Back
          </button>

          {onSkip && (
            <button
              onClick={onSkip}
              className="px-base py-half text-sm text-low hover:text-normal"
            >
              Skip to discussion
            </button>
          )}
        </div>

        <PrimaryButton
          onClick={handleNext}
          disabled={!hasCurrentAnswer || isLoading}
          actionIcon={
            isLoading ? 'spinner' : isLastQuestion ? CheckIcon : ArrowRightIcon
          }
        >
          {isLastQuestion ? 'Generate User Stories' : 'Next'}
        </PrimaryButton>
      </div>
    </div>
  );
}

// Default guided questions for PM feature analysis
export const defaultFeatureQuestions: Question[] = [
  {
    id: 'problem',
    text: 'What user problem or business need does this address?',
    type: 'text',
    hint: 'Focus on the "why" - the pain point, opportunity, or goal driving this initiative.',
  },
  {
    id: 'users',
    text: 'Who are the target users and stakeholders?',
    type: 'text',
    hint: 'Describe user personas, roles, or segments. Include internal stakeholders if relevant.',
  },
  {
    id: 'success',
    text: 'How will you measure success?',
    type: 'text',
    hint: 'Define KPIs, OKRs, or qualitative outcomes. What does "done well" look like?',
  },
  {
    id: 'scope',
    text: 'What is the MVP scope?',
    type: 'text',
    hint: 'List must-have capabilities for v1. What can wait for later iterations?',
  },
  {
    id: 'constraints',
    text: 'What constraints should we consider?',
    type: 'multi-choice',
    options: [
      'Fixed deadline or launch date',
      'Limited engineering resources',
      'Dependencies on other teams',
      'Compliance or legal requirements',
      'Budget constraints',
      'No major constraints',
    ],
  },
  {
    id: 'risks',
    text: 'What are the key risks or open questions?',
    type: 'text',
    hint: 'Consider user adoption, technical feasibility, market timing, or resource risks.',
  },
];
