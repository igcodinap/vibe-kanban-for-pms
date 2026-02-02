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
          <span>Guided Analysis</span>
          <span>
            {answeredCount} of {questions.length} answered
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
              Skip to free-form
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
          {isLastQuestion ? 'Complete Analysis' : 'Next Question'}
        </PrimaryButton>
      </div>
    </div>
  );
}

// Default guided questions for feature analysis
export const defaultFeatureQuestions: Question[] = [
  {
    id: 'problem',
    text: 'What problem does this feature solve for users?',
    type: 'text',
    hint: 'Focus on the user pain point or need, not the solution.',
  },
  {
    id: 'users',
    text: 'Who are the primary users of this feature?',
    type: 'text',
    hint: 'Be specific about user roles, segments, or personas.',
  },
  {
    id: 'success',
    text: 'How will you measure if this feature is successful?',
    type: 'text',
    hint: 'Think about metrics, KPIs, or qualitative indicators.',
  },
  {
    id: 'scope',
    text: 'What is the minimum viable scope for the first version?',
    type: 'text',
    hint: 'Focus on must-haves vs nice-to-haves.',
  },
  {
    id: 'constraints',
    text: 'Are there any technical or business constraints to consider?',
    type: 'multi-choice',
    options: [
      'Timeline/deadline pressure',
      'Budget limitations',
      'Technical debt concerns',
      'Third-party dependencies',
      'Compliance/regulatory requirements',
      'No major constraints',
    ],
  },
  {
    id: 'risks',
    text: 'What are the biggest risks or unknowns?',
    type: 'text',
    hint: 'Consider technical, business, and user adoption risks.',
  },
];
