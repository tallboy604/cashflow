import { useState } from 'react';
import {
  ArrowRight,
  Database,
  FolderOpen,
  HardDrive,
} from 'lucide-react';
import {
  AccountCashflowPreview,
  CategoryMonthPreview,
  OverviewPreview,
  YoyComparisonPreview,
} from './SplashPreviews';

interface WelcomeViewProps {
  isHydratingStorage: boolean;
  isLoadingFile?: boolean;
  notice: string | null;
  onLoadFromFile: () => void;
  onGetStarted: () => void;
}

type PreviewTab = 'overview' | 'categories' | 'accounts' | 'yoy';

const PREVIEW_TABS: { id: PreviewTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'categories', label: 'Categories' },
  { id: 'accounts', label: 'Accounts' },
  { id: 'yoy', label: 'YoY' },
];

const CAPABILITIES = [
  {
    num: '01.',
    title: 'Multi-format statement imports',
    body: 'Import WealthSimple CSV, bank QFX, and HomeBank (.xhb) files with automatic duplicate detection across overlapping exports.',
  },
  {
    num: '02.',
    title: 'Categories, subcategories & keyword rules',
    body: 'Organize income, expenses, and excluded transfers into two-level hierarchies. Automate tagging with contains, starts-with, and regex rules.',
  },
  {
    num: '03.',
    title: 'Four interactive cashflow reports',
    body: 'Inspect Overview KPIs, the 12-month Category Cashflow matrix and horizontal bar chart, Account Cashflow, and multi-year YoY comparisons.',
  },
  {
    num: '04.',
    title: 'Typed accounts & credit/debit charts',
    body: 'Classify accounts as Physical Cash, Chequing/Savings, Credit, or Investment. Rename, merge, or close accounts and inspect monthly credit vs debit bars.',
  },
  {
    num: '05.',
    title: 'Filtered PDF, CSV & clipboard exports',
    body: 'Export any report view to PDF with your active year, month, account, and category filters applied, or copy TSV straight to a spreadsheet.',
  },
  {
    num: '06.',
    title: 'Automatic browser storage & local JSON',
    body: 'Your ledger auto-saves locally in the browser across refreshes and restarts, with one-click JSON file backups and storage clearing anytime.',
  },
];

export function StorageLoadingSpinner() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#F6F8F9] dark:bg-[#0D1114] px-6">
      <div className="w-10 h-10 rounded-full border-2 border-blue-600/20 border-t-blue-700 dark:border-blue-400/20 dark:border-t-blue-400 animate-spin" />
      <p className="mt-4 text-sm font-medium text-slate-600 dark:text-slate-400">
        Loading your local ledger…
      </p>
    </div>
  );
}

export function WelcomeView({
  isHydratingStorage,
  isLoadingFile = false,
  notice,
  onLoadFromFile,
  onGetStarted,
}: WelcomeViewProps) {
  const [activePreview, setActivePreview] = useState<PreviewTab>('overview');

  if (isHydratingStorage) {
    return <StorageLoadingSpinner />;
  }

  const renderHeroPreview = () => {
    switch (activePreview) {
      case 'categories':
        return <CategoryMonthPreview />;
      case 'accounts':
        return <AccountCashflowPreview />;
      case 'yoy':
        return <YoyComparisonPreview />;
      default:
        return <OverviewPreview />;
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8F9] dark:bg-[#0D1114] text-slate-900 dark:text-slate-100">
      {/* Top Bar (3-zone contract) */}
      <header className="sticky top-0 z-30 bg-[#F6F8F9]/90 dark:bg-[#0D1114]/90 backdrop-blur-sm border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-14 flex items-center justify-between gap-8">
          <div className="flex items-center gap-2.5 shrink-0">
            <img
              src={`${import.meta.env.BASE_URL}assets/clear-cashflow-logo.png`}
              alt="Clear Cashflow logo"
              referrerPolicy="no-referrer"
              className="w-8 h-8 object-contain shrink-0"
            />
            <span className="font-display font-semibold text-base tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
              Clear Cashflow
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400">
            <a
              href="#previews"
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Previews
            </a>
            <a
              href="#capabilities"
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#storage"
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Storage
            </a>
          </nav>

          <button
            type="button"
            onClick={onGetStarted}
            className="min-h-[36px] px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Get started
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-8">
        {/* Hero Split */}
        <section className="py-10 sm:py-14 lg:py-16 grid lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-5 space-y-5 lg:pt-2">
            <h1 className="font-display font-bold text-3xl sm:text-4xl lg:text-[44px] leading-[1.12] tracking-tight text-slate-900 dark:text-slate-50 [text-wrap:balance]">
              See where your money goes across every account and year.
            </h1>
            <p className="text-[15px] text-slate-600 dark:text-slate-300 leading-relaxed max-w-lg">
              Import WealthSimple CSV, bank QFX, and HomeBank (.xhb) statements, auto-categorize transactions with keyword rules, explore four cashflow reports with PDF export, and keep everything privately in your browser and local JSON files.
            </p>

            <div className="pt-1 space-y-2.5 max-w-sm">
              <button
                type="button"
                onClick={onGetStarted}
                className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>Get started</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onLoadFromFile}
                disabled={isLoadingFile}
                className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-white dark:bg-[#161D22] hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-medium text-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <FolderOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>{isLoadingFile ? 'Loading file…' : 'Load ledger from file…'}</span>
              </button>

              {notice && (
                <div
                  role="alert"
                  className="text-xs text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl p-3.5"
                >
                  <p className="font-semibold">{notice}</p>
                </div>
              )}

              <p className="text-xs text-slate-500 dark:text-slate-400 pt-0.5 leading-relaxed">
                Start right away with no account or cloud sign-in required. Everything stays in your browser storage and can be exported or reloaded from a local JSON file anytime.
              </p>
            </div>
          </div>

          {/* Interactive Hero Preview Frame */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="tablist"
                aria-label="Sample report previews"
                className="inline-flex items-center gap-0.5 p-1 bg-slate-200/70 dark:bg-slate-800/80 rounded-xl"
              >
                {PREVIEW_TABS.map((tab) => {
                  const isActive = activePreview === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActivePreview(tab.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-white dark:bg-[#161D22] text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Sample preview · illustrative 2025 figures
              </span>
            </div>

            {renderHeroPreview()}
          </div>
        </section>

        {/* Detailed Sample Screenshot Tour */}
        <section
          id="previews"
          className="py-12 sm:py-16 border-t border-slate-200/80 dark:border-slate-800/80 space-y-14 sm:space-y-16"
        >
          <div className="max-w-2xl space-y-2">
            <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-slate-900 dark:text-slate-50 [text-wrap:balance]">
              Sample views from the ledger
            </h2>
            <p className="text-sm sm:text-[15px] text-slate-600 dark:text-slate-400">
              Every figure below uses realistic mock data for a sample 2025 household so you can see how reports, filters, and drill-downs work before importing your own statements.
            </p>
          </div>

          {/* Row 1: Categories by Month + Drill-Down */}
          <div className="grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-4 space-y-3">
              <p className="text-xs font-mono tabular-nums text-blue-600 dark:text-blue-400">
                01. Category Cashflow
              </p>
              <h3 className="font-display font-semibold text-xl text-slate-900 dark:text-slate-50 [text-wrap:balance]">
                Compare categories month by month and drill straight into transactions
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Unstacked horizontal bars grouped by month make seasonal spikes easy to spot. Filter independently across top-level categories and subcategories, then click any bar or matrix cell to inspect transactions, read notes, and recategorize inline.
              </p>
            </div>
            <div className="lg:col-span-8">
              <CategoryMonthPreview />
            </div>
          </div>

          {/* Row 2: Cashflow by Account + Credit/Debit Bars */}
          <div className="grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 order-2 lg:order-1">
              <AccountCashflowPreview />
            </div>
            <div className="lg:col-span-4 space-y-3 order-1 lg:order-2">
              <p className="text-xs font-mono tabular-nums text-blue-600 dark:text-blue-400">
                02. Account Cashflow
              </p>
              <h3 className="font-display font-semibold text-xl text-slate-900 dark:text-slate-50 [text-wrap:balance]">
                Separate Physical Cash, Chequing/Savings, Credit, and Investment accounts
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Assign an editable type to every account, mark older accounts as closed, and filter the account matrix by type. Below the table, each account gets its own monthly chart comparing Credit and Debit side by side.
              </p>
            </div>
          </div>

          {/* Row 3: YoY Comparison & PDF Export */}
          <div className="grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-4 space-y-3">
              <p className="text-xs font-mono tabular-nums text-blue-600 dark:text-blue-400">
                03. Year-over-Year &amp; PDF Export
              </p>
              <h3 className="font-display font-semibold text-xl text-slate-900 dark:text-slate-50 [text-wrap:balance]">
                Benchmark monthly averages across multiple years and share clean PDFs
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Compare your focus year against any prior years in your ledger, sort by biggest increases or savings, and export any filtered report view to PDF or CSV in one click.
              </p>
            </div>
            <div className="lg:col-span-8">
              <YoyComparisonPreview />
            </div>
          </div>
        </section>

        {/* Capabilities List */}
        <section
          id="capabilities"
          className="py-12 sm:py-16 border-t border-slate-200/80 dark:border-slate-800/80 space-y-8"
        >
          <div className="max-w-2xl space-y-2">
            <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-slate-900 dark:text-slate-50">
              What&apos;s included
            </h2>
            <p className="text-sm sm:text-[15px] text-slate-600 dark:text-slate-400">
              Built for fast monthly reconciliation across multiple years of personal or household records.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-7">
            {CAPABILITIES.map((item) => (
              <div
                key={item.num}
                className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-1.5"
              >
                <p className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500">
                  {item.num}
                </p>
                <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
                  {item.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Storage & Privacy */}
        <section
          id="storage"
          className="py-12 sm:py-16 border-t border-slate-200/80 dark:border-slate-800/80 space-y-8"
        >
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3">
              <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <Database className="w-4 h-4" />
              </div>
              <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
                Automatic Browser Storage
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Every edit, import, and categorization rule saves automatically inside your browser&apos;s local storage so refreshing or restarting picks up right where you left off—and you can clear browser storage completely whenever you want.
              </p>
            </div>

            <div className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3">
              <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center">
                <HardDrive className="w-4 h-4" />
              </div>
              <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
                Portable Local JSON File
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Open and back up your readable JSON ledger using your computer&apos;s standard file selector dialog—no login, no server database, and your categories, keyword rules, closed accounts, and account types all travel together in one file.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              Ready to explore your own cashflow?
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onLoadFromFile}
                disabled={isLoadingFile}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-white dark:bg-[#161D22] hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-medium text-sm inline-flex items-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <FolderOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>Load from file…</span>
              </button>
              <button
                type="button"
                onClick={onGetStarted}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <span>Get started</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200/80 dark:border-slate-800/80 py-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>Clear Cashflow</span>
          <span>No server database · Stored privately in your browser and local JSON files.</span>
        </div>
      </footer>
    </div>
  );
}
