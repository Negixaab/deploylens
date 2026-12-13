import { useCallback, useEffect, useState } from 'react';
import { Activity, AlertCircle, CheckCircle2, RefreshCw, ShieldCheck } from 'lucide-react';
import { checkApiHealth } from './services/api.js';

export default function App() {
  const [health, setHealth] = useState(null);
  const [status, setStatus] = useState('loading');
  const [errorMessage, setErrorMessage] = useState('');

  const loadHealth = useCallback(async () => {
    setStatus('loading');
    setErrorMessage('');

    try {
      const payload = await checkApiHealth();
      setHealth(payload?.data ?? null);
      setStatus('success');
    } catch (error) {
      const message =
        error?.response?.data?.error?.message ||
        error?.message ||
        'Unable to reach the DeployLens API.';
      setErrorMessage(message);
      setHealth(null);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    loadHealth();
  }, [loadHealth]);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-6">
      <main className="w-full max-w-xl rounded-xl border border-zinc-800 bg-zinc-900/70 p-6 sm:p-8 shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-zinc-800 pb-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-800 text-emerald-400">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-zinc-100">
                DeployLens 2.0
              </h1>
              <p className="text-xs text-zinc-400">
                Evidence-Based Release Readiness &amp; Risk Analysis
              </p>
            </div>
          </div>
          <span className="rounded-full border border-zinc-700 bg-zinc-800/80 px-2.5 py-1 text-xs font-medium text-zinc-300">
            Phase 1 Skeleton
          </span>
        </div>

        <section className="mt-6 space-y-4" aria-live="polite">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-medium text-zinc-300">
              <Activity className="h-4 w-4 text-zinc-400" aria-hidden="true" />
              <span>API Connectivity (`/api/health`)</span>
            </div>
            <button
              type="button"
              onClick={loadHealth}
              disabled={status === 'loading'}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${status === 'loading' ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Re-check</span>
            </button>
          </div>

          {status === 'loading' && (
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-4 text-sm text-zinc-400">
              Checking backend health via relative <code>/api/health</code>...
            </div>
          )}

          {status === 'success' && health && (
            <div className="rounded-lg border border-emerald-900/60 bg-emerald-950/30 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium text-emerald-400">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>API Connected — Status: {health.status}</span>
              </div>
              <dl className="grid grid-cols-1 gap-2 text-xs text-zinc-300 sm:grid-cols-2">
                <div className="rounded border border-zinc-800/80 bg-zinc-950/60 px-3 py-2">
                  <dt className="text-zinc-500">Service</dt>
                  <dd className="mt-0.5 font-mono text-zinc-200">{health.service}</dd>
                </div>
                <div className="rounded border border-zinc-800/80 bg-zinc-950/60 px-3 py-2">
                  <dt className="text-zinc-500">Environment</dt>
                  <dd className="mt-0.5 font-mono text-zinc-200">{health.environment}</dd>
                </div>
                <div className="rounded border border-zinc-800/80 bg-zinc-950/60 px-3 py-2 sm:col-span-2">
                  <dt className="text-zinc-500">Timestamp</dt>
                  <dd className="mt-0.5 font-mono text-zinc-200">{health.timestamp}</dd>
                </div>
              </dl>
            </div>
          )}

          {status === 'error' && (
            <div className="rounded-lg border border-red-900/60 bg-red-950/30 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-medium text-red-400">
                <AlertCircle className="h-4 w-4" aria-hidden="true" />
                <span>API Unreachable</span>
              </div>
              <p className="text-xs text-red-200/90">{errorMessage}</p>
            </div>
          )}
        </section>

        <footer className="mt-6 border-t border-zinc-800 pt-4 text-xs text-zinc-500">
          Authentication, MongoDB persistence, and the risk engine will be wired in upcoming phases.
        </footer>
      </main>
    </div>
  );
}
