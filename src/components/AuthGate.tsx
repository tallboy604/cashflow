import { useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  FileSpreadsheet,
  KeyRound,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import {
  getActiveGoogleClientId,
  getCustomGoogleClientId,
  GOOGLE_CLIENT_ID,
  setCustomGoogleClientId,
} from '../services/auth';

interface AuthGateProps {
  isCheckingAuth: boolean;
  isSigningIn: boolean;
  notice: string | null;
  onSignIn: () => void;
  onGetStarted: () => void;
}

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

export function AuthGate({ isCheckingAuth, isSigningIn, notice, onSignIn, onGetStarted }: AuthGateProps) {
  const [showOAuthSetup, setShowOAuthSetup] = useState(false);
  const [customClientId, setCustomClientId] = useState(() => getCustomGoogleClientId());
  const [copiedOrigin, setCopiedOrigin] = useState(false);
  const [savedClientNotice, setSavedClientNotice] = useState<string | null>(null);

  if (isCheckingAuth) {
    return <AuthLoadingSpinner />;
  }

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const activeClientId = getActiveGoogleClientId();
  const isOriginMismatch = Boolean(notice && notice.toLowerCase().includes('origin'));

  const handleCopyOrigin = async () => {
    if (!currentOrigin || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(currentOrigin);
      setCopiedOrigin(true);
      window.setTimeout(() => setCopiedOrigin(false), 1800);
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

  return (
    <div className="min-h-screen bg-[#F6F8F9] dark:bg-[#0D1114] flex flex-col justify-between px-4 py-8 sm:px-8 lg:px-12">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-600 dark:bg-blue-500 flex items-center justify-center text-white dark:text-slate-950 font-display font-bold text-base">
            M
          </div>
          <span className="font-display font-semibold text-lg tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            Meridian Cashflow
          </span>
        </div>
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
          Optional Google Drive Sync
        </span>
      </header>

      <main className="max-w-5xl w-full mx-auto my-auto py-10 grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        <div className="lg:col-span-7 space-y-6">
          <h1 className="font-display font-bold text-3xl sm:text-4xl lg:text-[42px] leading-[1.15] tracking-tight text-slate-900 dark:text-slate-50 max-w-xl [text-wrap:balance]">
            Understand your cashflow without manual spreadsheet work.
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
            Import WealthSimple CSV and bank QFX statements, auto-categorize transactions using your own keyword rules, and inspect an annual category-by-month cashflow matrix.
          </p>

          <div className="pt-2 space-y-3.5 max-w-md">
            <button
              type="button"
              onClick={onGetStarted}
              className="w-full min-h-[46px] px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm inline-flex items-center justify-center gap-2 transition-colors shadow-sm"
            >
              <span>Get started</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="pt-1">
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
            </div>

            {notice && (
              <p
                role="alert"
                className="text-sm text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl px-4 py-2.5"
              >
                {notice}
              </p>
            )}

            <p className="text-xs text-slate-500 dark:text-slate-400">
              You can jump right in without an account, or sign in with Google to back up and sync your ledger directly to your private Google Drive.
            </p>

            <div>
              <button
                type="button"
                onClick={() => setShowOAuthSetup((v) => !v)}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1.5"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>
                  {showOAuthSetup || isOriginMismatch
                    ? 'Hide OAuth & GitHub Pages settings'
                    : 'Deploying to GitHub Pages? Configure OAuth'}
                </span>
              </button>

              {(showOAuthSetup || isOriginMismatch) && (
                <div className="mt-2.5 bg-white dark:bg-[#161D22] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-3 text-xs">
                  <div className="space-y-1">
                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      Current Origin &amp; Active OAuth Client
                    </p>
                    <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                      Add this exact origin under <strong className="font-medium text-slate-700 dark:text-slate-300">Authorized JavaScript origins</strong> in Google Cloud Console, or use your own Web OAuth Client ID below.
                    </p>
                    <div className="flex items-center gap-1.5 pt-1">
                      <code className="flex-1 font-mono text-[11px] bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-200 px-2.5 py-1.5 rounded-lg truncate">
                        {currentOrigin || 'Unavailable'}
                      </code>
                      <button
                        type="button"
                        onClick={handleCopyOrigin}
                        className="min-h-[30px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 transition-colors shrink-0"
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
                    <p className="text-[11px] font-mono text-slate-400 dark:text-slate-500 truncate pt-0.5">
                      Active Client ID: {activeClientId}
                    </p>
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
                        className="min-h-[34px] px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium transition-colors shrink-0"
                      >
                        Save
                      </button>
                      {customClientId && (
                        <button
                          type="button"
                          onClick={() => {
                            setCustomClientId('');
                            setCustomGoogleClientId('');
                            setSavedClientNotice('Reverted to default Google OAuth Client ID.');
                          }}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-medium transition-colors shrink-0"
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

        <div className="lg:col-span-5 bg-white dark:bg-[#161D22] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 space-y-5 shadow-xs">
          <h2 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
            Built for your monthly workflow
          </h2>
          <div className="space-y-4">
            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  WealthSimple CSV &amp; QFX Import
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  Automatic duplicate detection across overlapping bank and credit card exports.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Keyword Auto-Categorization
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  Custom categories with sub-categories, priority keyword rules, and 1-click drill-downs.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Private Google Drive JSON Storage
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  No server database—your readable JSON ledger stays in your own Drive or browser memory.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 flex items-center justify-center shrink-0">
                <Smartphone className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Phone &amp; Desktop Ready
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  Thumb-friendly mobile navigation and a full 12-month annual cashflow matrix on desktop.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-xs text-slate-500 dark:text-slate-500">
        Meridian Cashflow · Run locally or sync with Google Drive.
      </footer>
    </div>
  );
}
