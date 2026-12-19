import {
  BarChart3,
  FileInput,
  FileText,
  FolderOpen,
  ListFilter,
  Moon,
  Plus,
  Save,
  Settings,
  Sun,
  Undo2,
} from 'lucide-react';

export type NavTab = 'report' | 'transactions' | 'settings';

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: typeof BarChart3;
}> = [
  { id: 'report', label: 'Reports', shortLabel: 'Reports', icon: BarChart3 },
  { id: 'transactions', label: 'Transactions', shortLabel: 'Transactions', icon: ListFilter },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

interface AppSidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  uncategorizedCount: number;
  undoCount: number;
  lastUndoLabel?: string;
  isFileBusy: boolean;
  localFileName: string | null;
  hasUnsavedFileChanges: boolean;
  isDark: boolean;
  onAddExpense: () => void;
  onOpenImport: () => void;
  onUndo: () => void;
  onRequestLoadFromFile: () => void;
  onSaveToLocalFile: () => void;
  onOpenStorageModal: () => void;
  onToggleDark: () => void;
}

export function AppSidebar({
  activeTab,
  onSelectTab,
  uncategorizedCount,
  undoCount,
  lastUndoLabel,
  isFileBusy,
  localFileName,
  hasUnsavedFileChanges,
  isDark,
  onAddExpense,
  onOpenImport,
  onUndo,
  onRequestLoadFromFile,
  onSaveToLocalFile,
  onOpenStorageModal,
  onToggleDark,
}: AppSidebarProps) {
  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-56 lg:fixed lg:inset-y-0 bg-white dark:bg-[#13191D] border-r border-slate-200 dark:border-slate-800 px-3 py-3.5 justify-between z-20">
      <div className="space-y-4">
        <div className="px-1.5 flex items-center gap-2.5">
          <img
            src={`${import.meta.env.BASE_URL}assets/clear-cashflow-logo.png`}
            alt="Clear Cashflow logo"
            referrerPolicy="no-referrer"
            className="w-8 h-8 object-contain shrink-0"
          />
          <span className="font-display font-bold text-sm tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            Clear Cashflow
          </span>
        </div>

        <div className="space-y-1.5">
          <button
            type="button"
            onClick={onAddExpense}
            className="w-full min-h-[38px] px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors shadow-xs whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New Expense
          </button>

          <button
            type="button"
            onClick={onOpenImport}
            className="w-full min-h-[36px] px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <FileInput className="w-3.5 h-3.5" />
            Import Statement
          </button>
        </div>

        <nav className="space-y-0.5" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full min-h-[38px] px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between transition-colors ${
                  active
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="whitespace-nowrap">{item.label}</span>
                </span>
                {item.id === 'transactions' && uncategorizedCount > 0 && (
                  <span className="font-mono tabular-nums text-xs text-amber-700 dark:text-amber-400">
                    {uncategorizedCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Storage, CCF Data File & Theme Controls */}
      <div className="space-y-1.5 pt-3 border-t border-slate-200 dark:border-slate-800">
        <button
          type="button"
          disabled={undoCount === 0}
          onClick={onUndo}
          title={
            undoCount > 0 && lastUndoLabel
              ? `Undo: ${lastUndoLabel} (Ctrl+Z)`
              : 'Nothing to undo'
          }
          className="w-full min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center justify-between transition-colors border bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none"
        >
          <span className="flex items-center gap-2 min-w-0">
            <Undo2 className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {undoCount > 0 ? `Undo (${undoCount})` : 'Undo'}
            </span>
          </span>
          {undoCount > 0 && (
            <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500 shrink-0">
              ⌘Z
            </span>
          )}
        </button>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={isFileBusy}
            onClick={onRequestLoadFromFile}
            title="Load CCF Data File (.ccf.json)"
            className="min-h-[34px] px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition-colors border bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <FolderOpen className="w-3.5 h-3.5 shrink-0" />
            <span>Load File</span>
          </button>
          <button
            type="button"
            disabled={isFileBusy}
            onClick={onSaveToLocalFile}
            title={localFileName ? `Save to ${localFileName}` : 'Save CCF Data File (.ccf.json)'}
            className={`min-h-[34px] px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition-colors border disabled:opacity-40 ${
              hasUnsavedFileChanges
                ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-300 hover:bg-amber-100/70'
                : 'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Save className="w-3.5 h-3.5 shrink-0" />
            <span>Save File</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenStorageModal}
            className="flex-1 min-h-[34px] px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 truncate transition-colors"
          >
            <FileText className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{localFileName ?? 'CCF Data File & Storage'}</span>
          </button>
          <button
            type="button"
            onClick={onToggleDark}
            aria-label="Toggle dark mode"
            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </aside>
  );
}

interface MobileTopBarProps {
  undoCount: number;
  lastUndoLabel?: string;
  hasUnsavedFileChanges: boolean;
  isDark: boolean;
  onUndo: () => void;
  onAddExpense: () => void;
  onOpenImport: () => void;
  onOpenStorageModal: () => void;
  onToggleDark: () => void;
}

export function MobileTopBar({
  undoCount,
  lastUndoLabel,
  hasUnsavedFileChanges,
  isDark,
  onUndo,
  onAddExpense,
  onOpenImport,
  onOpenStorageModal,
  onToggleDark,
}: MobileTopBarProps) {
  return (
    <header className="lg:hidden sticky top-0 z-30 h-12 px-3 bg-white/90 dark:bg-[#13191D]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <img
          src={`${import.meta.env.BASE_URL}assets/clear-cashflow-logo.png`}
          alt="Clear Cashflow logo"
          referrerPolicy="no-referrer"
          className="w-7 h-7 object-contain shrink-0"
        />
        <span className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
          Clear Cashflow
        </span>
      </div>

      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          onClick={onAddExpense}
          aria-label="New expense"
          title="New expense"
          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onOpenImport}
          aria-label="Import statement"
          title="Import statement"
          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <FileInput className="w-4 h-4" />
        </button>
        <button
          type="button"
          disabled={undoCount === 0}
          onClick={onUndo}
          title={
            undoCount > 0 && lastUndoLabel ? `Undo: ${lastUndoLabel}` : 'Nothing to undo'
          }
          aria-label={
            undoCount > 0 && lastUndoLabel
              ? `Undo ${lastUndoLabel}`
              : 'Undo last change'
          }
          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:pointer-events-none"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onOpenStorageModal}
          aria-label="CCF Data File and browser storage"
          title="CCF Data File & storage"
          className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl ${
            hasUnsavedFileChanges
              ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <FileText className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onToggleDark}
          aria-label="Toggle dark mode"
          className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
}

interface MobileBottomNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
}

export function MobileBottomNav({ activeTab, onSelectTab }: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Mobile navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#13191D]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
    >
      <div className="grid grid-cols-3 h-14">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 transition-colors ${
                active
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] sm:text-[11px] font-medium tracking-tight truncate max-w-full px-0.5">
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
