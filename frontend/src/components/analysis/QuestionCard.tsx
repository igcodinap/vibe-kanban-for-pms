import { cn } from '@/lib/utils';
import { CheckCircleIcon } from '@phosphor-icons/react';

export interface Question {
  id: string;
  text: string;
  type: 'text' | 'choice' | 'multi-choice';
  options?: string[];
  hint?: string;
}

interface QuestionCardProps {
  question: Question;
  answer?: string | string[];
  isActive: boolean;
  isAnswered: boolean;
  questionNumber: number;
  totalQuestions: number;
  onAnswer: (answer: string | string[]) => void;
  className?: string;
}

export function QuestionCard({
  question,
  answer,
  isActive,
  isAnswered,
  questionNumber,
  totalQuestions,
  onAnswer,
  className,
}: QuestionCardProps) {
  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    onAnswer(e.target.value);
  };

  const handleChoiceSelect = (option: string) => {
    if (question.type === 'multi-choice') {
      const currentAnswers = Array.isArray(answer) ? answer : [];
      if (currentAnswers.includes(option)) {
        onAnswer(currentAnswers.filter((a) => a !== option));
      } else {
        onAnswer([...currentAnswers, option]);
      }
    } else {
      onAnswer(option);
    }
  };

  const isOptionSelected = (option: string) => {
    if (Array.isArray(answer)) {
      return answer.includes(option);
    }
    return answer === option;
  };

  return (
    <div
      className={cn(
        'p-base rounded-sm border transition-all',
        isActive
          ? 'border-brand bg-secondary'
          : isAnswered
            ? 'border-success/50 bg-success/5'
            : 'border-primary bg-primary opacity-50',
        className
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-base">
        <span className="text-xs text-low">
          Question {questionNumber} of {totalQuestions}
        </span>
        {isAnswered && (
          <CheckCircleIcon className="size-icon-sm text-success" weight="fill" />
        )}
      </div>

      {/* Question */}
      <p className="text-sm font-medium text-high mb-base">{question.text}</p>

      {/* Hint */}
      {question.hint && (
        <p className="text-xs text-low mb-base italic">{question.hint}</p>
      )}

      {/* Answer Input */}
      {isActive && (
        <div className="mt-base">
          {question.type === 'text' ? (
            <textarea
              value={typeof answer === 'string' ? answer : ''}
              onChange={handleTextChange}
              placeholder="Type your answer..."
              rows={3}
              className="w-full px-base py-half bg-primary rounded-sm border border-primary text-sm text-normal placeholder:text-low focus:outline-none focus:ring-1 focus:ring-brand resize-none"
              autoFocus
            />
          ) : (
            <div className="space-y-half">
              {question.options?.map((option) => (
                <button
                  key={option}
                  onClick={() => handleChoiceSelect(option)}
                  className={cn(
                    'w-full text-left px-base py-half rounded-sm border text-sm transition-all',
                    isOptionSelected(option)
                      ? 'border-brand bg-brand/10 text-high'
                      : 'border-primary bg-primary text-normal hover:border-brand/50'
                  )}
                >
                  {option}
                </button>
              ))}
              {question.type === 'multi-choice' && (
                <p className="text-xs text-low mt-half">
                  Select all that apply
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Answered display */}
      {!isActive && isAnswered && answer && (
        <div className="mt-half p-half bg-primary rounded-sm">
          <p className="text-xs text-low">Your answer:</p>
          <p className="text-sm text-normal">
            {Array.isArray(answer) ? answer.join(', ') : answer}
          </p>
        </div>
      )}
    </div>
  );
}
