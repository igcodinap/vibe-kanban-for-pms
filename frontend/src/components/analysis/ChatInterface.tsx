import { useState, useRef, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { PaperPlaneRightIcon, SpinnerIcon } from '@phosphor-icons/react';
import type { SessionMessage, MessagePhase } from 'shared/types';

interface ChatInterfaceProps {
  messages: SessionMessage[];
  onSendMessage: (content: string, phase: MessagePhase) => Promise<void>;
  phase: MessagePhase;
  isLoading?: boolean;
  placeholder?: string;
  className?: string;
}

export function ChatInterface({
  messages,
  onSendMessage,
  phase,
  isLoading,
  placeholder = 'Type your message...',
  className,
}: ChatInterfaceProps) {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 150)}px`;
    }
  }, [input]);

  const handleSubmit = async () => {
    if (!input.trim() || isLoading) return;

    const message = input.trim();
    setInput('');
    await onSendMessage(message, phase);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className={cn('flex flex-col h-full', className)}>
      {/* Messages */}
      <div className="flex-1 overflow-auto p-base space-y-base">
        {messages.length === 0 ? (
          <div className="text-center text-low text-sm py-double">
            <p>Refine requirements, ask clarifying questions, or request user story generation.</p>
          </div>
        ) : (
          messages.map((msg) => (
            <MessageBubble key={msg.id} message={msg} />
          ))
        )}
        {isLoading && (
          <div className="flex items-center gap-half text-low text-sm">
            <SpinnerIcon className="size-icon-sm animate-spin" />
            <span>Thinking...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="border-t border-primary p-base">
        <div className="flex items-end gap-half">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            rows={1}
            disabled={isLoading}
            className="flex-1 px-base py-half bg-secondary rounded-sm border border-primary text-sm text-normal placeholder:text-low focus:outline-none focus:ring-1 focus:ring-brand resize-none min-h-[36px] max-h-[150px]"
          />
          <button
            onClick={handleSubmit}
            disabled={!input.trim() || isLoading}
            className="flex items-center justify-center size-9 rounded-sm bg-brand text-on-brand hover:bg-brand-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isLoading ? (
              <SpinnerIcon className="size-icon-sm animate-spin" />
            ) : (
              <PaperPlaneRightIcon className="size-icon-sm" weight="fill" />
            )}
          </button>
        </div>
        <p className="text-xs text-low mt-half">
          Press Enter to send, Shift+Enter for new line
        </p>
      </div>
    </div>
  );
}

interface MessageBubbleProps {
  message: SessionMessage;
}

function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === 'user';
  const isSystem = message.role === 'system';

  return (
    <div
      className={cn(
        'max-w-[85%] rounded-sm p-base',
        isUser
          ? 'ml-auto bg-brand/10 border border-brand/20'
          : isSystem
            ? 'mx-auto bg-panel border border-primary text-center max-w-md'
            : 'mr-auto bg-secondary border border-primary'
      )}
    >
      {!isSystem && (
        <div className="flex items-center gap-half mb-half">
          <span className="text-xs font-medium text-low capitalize">
            {message.role}
          </span>
          <span className="text-xs text-low">•</span>
          <span className="text-xs text-low">
            {new Date(message.created_at).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        </div>
      )}
      <div
        className={cn(
          'text-sm whitespace-pre-wrap',
          isSystem ? 'text-low' : 'text-normal'
        )}
      >
        {message.content}
      </div>
    </div>
  );
}
