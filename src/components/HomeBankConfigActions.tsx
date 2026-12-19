import React, { useRef } from 'react';
import { FileInput, RotateCcw } from 'lucide-react';

interface HomeBankConfigActionsProps {
  onImportHomeBankFile: (file: File) => void;
  onRestoreDefaults: () => void;
}

export function HomeBankConfigActions({
  onImportHomeBankFile,
  onRestoreDefaults,
}: HomeBankConfigActionsProps) {
  const xhbInputRef = useRef<HTMLInputElement | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onImportHomeBankFile(file);
    e.target.value = '';
  };

  return (
    <>
      <input
        ref={xhbInputRef}
        type="file"
        accept=".xhb,.xml"
        className="hidden"
        onChange={handleChange}
      />
      <button
        type="button"
        onClick={() => xhbInputRef.current?.click()}
        className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
      >
        <FileInput className="w-3.5 h-3.5" />
        Import .xhb
      </button>
      <button
        type="button"
        onClick={onRestoreDefaults}
        className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        Load Defaults
      </button>
    </>
  );
}
