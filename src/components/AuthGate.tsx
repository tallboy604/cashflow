import { useState } from 'react';
import {
  ArrowRight,
  Check,
  Cloud,
  Copy,
  FolderOpen,
  HardDrive,
  KeyRound,
} from 'lucide-react';
import {
  getActiveGoogleClientId,
  getCustomGoogleClientId,
  GOOGLE_CLIENT_ID,
  setCustomGoogleClientId,
} from '../services/auth';
import {
  AccountCashflowPreview,
  CategoryMonthPreview,
  OverviewPreview,
  YoyComparisonPreview,
} from './SplashPreviews';

interface AuthGateProps {
  isCheckingAuth: boolean;
  isSigningIn: boolean;
  isLoadingFile?: boolean;
  notice: string | null;
  onSignIn: () => void;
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
    body: 'Inspect Overview KPIs, the 12-month category matrix and horizontal bar chart, Cashflow by Account, and multi-year YoY comparisons.',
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
    title: 'Bulk editing, undo & dual-theme mobile UI',
    body: 'Search, filter, inline-recategorize, bulk edit notes or accounts, and step back with Ctrl+Z across both light and dark modes on phone or desktop.',
  },
];

export function AuthLoadingSpinner() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#F6F8F9] dark:bg-[#0D1114] px-6">
      <div className="w-10 h-10 rounded-full border-2 border-blue-600/20 border-t-blue-700 dark:border-blue-400/20 dark:border-t-blue-400 animate-spin" />
      <p className="mt-4 text-sm font-medium text-slate-600 dark:text-slate-400">
        Checking session…
      </p>
    </div>
  );
}

export function AuthGate({
  isCheckingAuth,
  isSigningIn,
  isLoadingFile = false,
  notice,
  onSignIn,
  onLoadFromFile,
  onGetStarted,
}: AuthGateProps) {
  const [userToggledOAuth, setUserToggledOAuth] = useState<boolean | null>(null);
  const [customClientId, setCustomClientId] = useState(() => getCustomGoogleClientId());
  const [copiedOrigin, setCopiedOrigin] = useState(false);
  const [savedClientNotice, setSavedClientNotice] = useState<string | null>(null);
  const [activePreview, setActivePreview] = useState<PreviewTab>('overview');

  if (isCheckingAuth) {
    return <AuthLoadingSpinner />;
  }

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const activeClientId = getActiveGoogleClientId();
  const isOriginMismatch = Boolean(notice && notice.toLowerCase().includes('origin'));
  const isPanelOpen = userToggledOAuth !== null ? userToggledOAuth : isOriginMismatch;

  const handleCopyOrigin = async () => {
    if (!currentOrigin || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(currentOrigin);
      setCopiedOrigin(true);
      window.setTimeout(() => setCopiedOrigin(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSaveClientId = (e: React.FormEvent) => {
    e.preventDefault();
    setCustomGoogleClientId(customClientId);
    setSavedClientNotice(
      customClientId.trim()
        ? 'Custom Google OAuth Client ID saved for this browser.'
        : 'Reverted to default Google OAuth Client ID.'
    );
  };

  const handleResetToDefault = () => {
    setCustomClientId('');
    setCustomGoogleClientId('');
    setSavedClientNotice('Reverted to default Google OAuth Client ID.');
  };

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
            <div className="w-8 h-8 rounded-lg bg-blue-600 dark:bg-blue-500 flex items-center justify-center text-white dark:text-slate-950 font-display font-bold text-sm">
              M
            </div>
            <span className="font-display font-semibold text-base tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
              Meridian Cashflow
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
              Import WealthSimple CSV, bank QFX, and HomeBank (.xhb) statements, auto-categorize transactions with keyword rules, explore four cashflow reports with PDF export, and keep everything in a private local file or Google Drive.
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
                disabled={isLoadingFile || isSigningIn}
                className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-white dark:bg-[#161D22] hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-medium text-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <FolderOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>{isLoadingFile ? 'Loading file…' : 'Load ledger from file…'}</span>
              </button>

              <button
                type="button"
                onClick={onSignIn}
                disabled={isSigningIn}
                className="gsi-material-button w-full"
              >
                <div className="gsi-material-button-content-wrapper">
                  <div className="gsi-material-button-icon">
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      style={{ display: 'block' }}
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                  </div>
                  <span className="gsi-material-button-contents">
                    {isSigningIn ? 'Connecting to Google…' : 'Sign in with Google to sync Drive'}
                  </span>
                </div>
              </button>

              {notice && (
                <div
                  role="alert"
                  className="text-xs text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl p-3.5 space-y-2"
                >
                  <p className="font-semibold">{notice}</p>
                  {isOriginMismatch && (
                    <div className="text-[11px] text-slate-700 dark:text-slate-300 pt-2 border-t border-red-200 dark:border-red-800/80 space-y-1.5">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        How to resolve this in Google Cloud Console:
                      </p>
                      <ol className="list-decimal list-inside space-y-1 text-slate-600 dark:text-slate-300">
                        <li>Go to <strong>APIs &amp; Services → Credentials</strong>.</li>
                        <li>Edit OAuth 2.0 Client ID: <code className="font-mono bg-white dark:bg-slate-900 px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700">{activeClientId}</code></li>
                        <li>Under <strong>Authorized JavaScript origins</strong>, add this exact URL (no trailing slash):</li>
                      </ol>
                      <div className="flex items-center gap-1.5 pt-1">
                        <code className="flex-1 font-mono text-[11px] bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 truncate">
                          {currentOrigin}
                        </code>
                        <button
                          type="button"
                          onClick={handleCopyOrigin}
                          className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 font-medium inline-flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          {copiedOrigin ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy URL</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <p className="text-xs text-slate-500 dark:text-slate-400 pt-0.5 leading-relaxed">
                Start right away with no account required, open an existing ledger file, or sync privately with your own Google Drive.
              </p>

              <div>
                <button
                  type="button"
                  onClick={() => setUserToggledOAuth((prev) => (prev !== null ? !prev : !isPanelOpen))}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>
                    {isPanelOpen
                      ? 'Hide OAuth & origin settings'
                      : 'Configure OAuth origin or Client ID'}
                  </span>
                </button>

                {isPanelOpen && (
                  <div className="mt-2.5 bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-3 text-xs">
                    <div className="space-y-1">
                      <p className="font-semibold text-slate-800 dark:text-slate-200">
                        Current Origin &amp; Active OAuth Client
                      </p>
                      <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                        Add this exact URL under <strong className="font-medium text-slate-700 dark:text-slate-300">Authorized JavaScript origins</strong> for your OAuth Client ID in Google Cloud Console.
                      </p>
                      <div className="flex items-center gap-1.5 pt-1">
                        <code className="flex-1 font-mono text-[11px] bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-200 px-2.5 py-1.5 rounded-lg truncate">
                          {currentOrigin || 'Unavailable'}
                        </code>
                        <button
                          type="button"
                          onClick={handleCopyOrigin}
                          className="min-h-[30px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 transition-colors shrink-0 cursor-pointer"
                        >
                          {copiedOrigin ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-1 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-mono truncate max-w-[260px]">
                          Active Client ID: {activeClientId}
                        </span>
                        {getCustomGoogleClientId() && (
                          <button
                            type="button"
                            onClick={handleResetToDefault}
                            className="text-blue-600 dark:text-blue-400 hover:underline font-medium cursor-pointer"
                          >
                            Reset to default
                          </button>
                        )}
                      </div>
                    </div>

                    <form onSubmit={handleSaveClientId} className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <label className="block font-medium text-slate-700 dark:text-slate-300">
                        Custom Google OAuth Client ID (optional)
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={customClientId}
                          onChange={(e) => {
                            setCustomClientId(e.target.value);
                            setSavedClientNotice(null);
                          }}
                          placeholder={GOOGLE_CLIENT_ID}
                          className="flex-1 min-w-0 min-h-[34px] bg-slate-50 dark:bg-[#1B2329] border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1 text-[11px] font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                        />
                        <button
                          type="submit"
                          className="min-h-[34px] px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium transition-colors shrink-0 cursor-pointer"
                        >
                          Save
                        </button>
                        {customClientId && (
                          <button
                            type="button"
                            onClick={handleResetToDefault}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-medium transition-colors shrink-0 cursor-pointer"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                      {savedClientNotice && (
                        <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                          {savedClientNotice}
                        </p>
                      )}
                    </form>
                  </div>
                )}
              </div>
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
                01. Cashflow by Category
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
                02. Cashflow by Account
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
              <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center">
                <HardDrive className="w-4 h-4" />
              </div>
              <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
                Local JSON File
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Open and save your readable JSON ledger using your computer&apos;s standard file selector dialog—no account, no server database, and your categories, keyword rules, closed accounts, and account types all travel together in one file.
              </p>
            </div>

            <div className="bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3">
              <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <Cloud className="w-4 h-4" />
              </div>
              <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
                Private Google Drive Sync
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Sign in with Google to save and reload your ledger directly from your private Google Drive, complete with automatic backups when you want cross-device access without trusting a third-party backend.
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
                disabled={isLoadingFile || isSigningIn}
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
          <span>Meridian Cashflow</span>
          <span>No server database · Your ledger stays in your local file or Google Drive.</span>
        </div>
      </footer>
    </div>
  );
}
