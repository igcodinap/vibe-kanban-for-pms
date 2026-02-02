import { useState, useRef } from 'react';
import { cn } from '@/lib/utils';
import {
  ArrowRightIcon,
  FileTextIcon,
  UploadSimpleIcon,
  XIcon,
} from '@phosphor-icons/react';
import { PrimaryButton } from '@/components/ui-new/primitives/PrimaryButton';

interface BriefInputProps {
  onSubmit: (brief: string, title: string) => void;
  isLoading?: boolean;
  className?: string;
}

export function BriefInput({ onSubmit, isLoading, className }: BriefInputProps) {
  const [brief, setBrief] = useState('');
  const [title, setTitle] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = () => {
    if (!brief.trim()) return;
    const sessionTitle = title.trim() || 'Brief Analysis';
    onSubmit(brief.trim(), sessionTitle);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      setBrief(text);
      setFileName(file.name);
      if (!title.trim()) {
        setTitle(file.name.replace(/\.[^/.]+$/, ''));
      }
    } catch (error) {
      console.error('Failed to read file:', error);
    }
  };

  const handleClearFile = () => {
    setFileName(null);
    setBrief('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (!file) return;

    try {
      const text = await file.text();
      setBrief(text);
      setFileName(file.name);
      if (!title.trim()) {
        setTitle(file.name.replace(/\.[^/.]+$/, ''));
      }
    } catch (error) {
      console.error('Failed to read file:', error);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  return (
    <div className={cn('space-y-base', className)}>
      <div className="flex items-center gap-half text-brand">
        <FileTextIcon className="size-icon-base" weight="duotone" />
        <span className="text-sm font-medium">Extract requirements from existing documentation</span>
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
            placeholder="e.g., Q1 Mobile App Launch"
            className="w-full px-base py-half bg-secondary rounded-sm border border-primary text-base text-normal placeholder:text-low focus:outline-none focus:ring-1 focus:ring-brand"
            disabled={isLoading}
          />
        </div>

        <div className="space-y-half">
          <div className="flex items-center justify-between">
            <label htmlFor="brief-input" className="text-sm font-medium text-normal">
              Product Brief or Requirements Document
            </label>
            <div className="flex items-center gap-half">
              {fileName && (
                <button
                  onClick={handleClearFile}
                  className="flex items-center gap-half text-xs text-low hover:text-normal"
                >
                  <XIcon className="size-icon-xs" />
                  {fileName}
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.markdown"
                onChange={handleFileUpload}
                className="hidden"
                id="file-upload"
              />
              <label
                htmlFor="file-upload"
                className="flex items-center gap-half px-half py-half text-xs text-low hover:text-normal cursor-pointer"
              >
                <UploadSimpleIcon className="size-icon-xs" />
                Upload file
              </label>
            </div>
          </div>
          <textarea
            id="brief-input"
            value={brief}
            onChange={(e) => {
              setBrief(e.target.value);
              if (fileName) setFileName(null);
            }}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            placeholder="Paste your PRD, stakeholder notes, meeting summary, or requirements document. I'll identify user stories, acceptance criteria, and potential gaps..."
            rows={12}
            className="w-full px-base py-base bg-secondary rounded-sm border border-primary text-base text-normal placeholder:text-low focus:outline-none focus:ring-1 focus:ring-brand resize-none font-mono text-sm"
            disabled={isLoading}
          />
          <p className="text-xs text-low">
            Supports PRDs, user research notes, stakeholder emails, or any product documentation.
          </p>
        </div>

        <div className="flex justify-end">
          <PrimaryButton
            onClick={handleSubmit}
            disabled={!brief.trim() || isLoading}
            actionIcon={isLoading ? 'spinner' : ArrowRightIcon}
          >
            {isLoading ? 'Analyzing...' : 'Extract Requirements'}
          </PrimaryButton>
        </div>
      </div>
    </div>
  );
}
