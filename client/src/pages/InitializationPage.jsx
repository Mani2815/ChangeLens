import { useCallback, useEffect, useState } from 'react';
import { fetchHealthStatus } from '../services/healthService.js';
import { extractApiErrorMessage } from '../services/apiClient.js';

const DATABASE_LABELS = {
  connected: { label: 'Connected', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  not_configured: {
    label: 'Not configured',
    tone: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  connecting: { label: 'Connecting', tone: 'bg-amber-50 text-amber-700 border-amber-200' },
  disconnecting: { label: 'Disconnecting', tone: 'bg-amber-50 text-amber-700 border-amber-200' },
  disconnected: { label: 'Disconnected', tone: 'bg-rose-50 text-rose-700 border-rose-200' },
};

function StatusBadge({ label, tone }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-xs font-medium ${tone}`}
    >
      {label}
    </span>
  );
}

export function InitializationPage() {
  const [state, setState] = useState({
    status: 'loading',
    health: null,
    error: null,
  });

  const checkHealth = useCallback(async (signal) => {
    setState({ status: 'loading', health: null, error: null });

    try {
      const payload = await fetchHealthStatus(signal);
      setState({ status: 'success', health: payload.data, error: null });
    } catch (error) {
      if (signal?.aborted || error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED') {
        return;
      }
      setState({
        status: 'error',
        health: null,
        error: extractApiErrorMessage(error),
      });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    checkHealth(controller.signal);
    return () => controller.abort();
  }, [checkHealth]);

  const dbMeta = state.health
    ? DATABASE_LABELS[state.health.database] || {
        label: state.health.database,
        tone: 'bg-slate-100 text-slate-700 border-slate-200',
      }
    : null;

  return (
    <section aria-labelledby="initialization-heading" className="space-y-6">
      <div className="space-y-1.5">
        <h2
          id="initialization-heading"
          className="text-2xl font-semibold tracking-tight text-slate-900"
        >
          Application Initialization
        </h2>
        <p className="text-sm text-slate-600">
          Dependency-aware software change impact and release validation platform. This view
          verifies frontend-to-backend connectivity during Phase 1 setup.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Backend Connection Status</h3>
            <p className="text-xs text-slate-500 mt-0.5 font-mono">GET /api/health</p>
          </div>
          <button
            type="button"
            onClick={() => checkHealth()}
            disabled={state.status === 'loading'}
            className="px-3 py-1.5 rounded-md text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 transition-colors"
          >
            {state.status === 'loading' ? 'Checking...' : 'Retry Check'}
          </button>
        </div>

        <div className="p-5" aria-busy={state.status === 'loading'}>
          {state.status === 'loading' && (
            <div role="status" className="flex items-center gap-3 text-sm text-slate-600">
              <span
                aria-hidden="true"
                className="w-4 h-4 rounded-full border-2 border-slate-300 border-t-indigo-600 animate-spin"
              />
              <span>Checking backend API health...</span>
            </div>
          )}

          {state.status === 'error' && (
            <div
              role="alert"
              className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 space-y-1"
            >
              <p className="font-medium">Backend unreachable</p>
              <p className="text-rose-700">{state.error}</p>
            </div>
          )}

          {state.status === 'success' && state.health && (
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="p-3 rounded-md border border-slate-200 bg-slate-50">
                <dt className="text-xs font-medium text-slate-500">API Service</dt>
                <dd className="mt-1.5 flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-900">{state.health.application}</span>
                  <StatusBadge
                    label={state.health.api === 'available' ? 'Available' : state.health.status}
                    tone="bg-emerald-50 text-emerald-700 border-emerald-200"
                  />
                </dd>
              </div>

              <div className="p-3 rounded-md border border-slate-200 bg-slate-50">
                <dt className="text-xs font-medium text-slate-500">Database Readiness</dt>
                <dd className="mt-1.5 flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-900">MongoDB</span>
                  <StatusBadge label={dbMeta.label} tone={dbMeta.tone} />
                </dd>
              </div>

              <div className="p-3 rounded-md border border-slate-200 bg-slate-50">
                <dt className="text-xs font-medium text-slate-500">Environment</dt>
                <dd className="mt-1 font-mono text-xs text-slate-800">
                  {state.health.environment}
                </dd>
              </div>

              <div className="p-3 rounded-md border border-slate-200 bg-slate-50">
                <dt className="text-xs font-medium text-slate-500">Last Checked (UTC)</dt>
                <dd className="mt-1 font-mono text-xs text-slate-800">{state.health.timestamp}</dd>
              </div>
            </dl>
          )}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <h3 className="text-sm font-semibold text-slate-900">Initialization Checklist</h3>
        <ul className="mt-3 space-y-2 text-sm text-slate-600">
          <li>React, Vite, Tailwind CSS, React Router, and Axios client initialized.</li>
          <li>Express API, security headers, CORS, and centralized error handling active.</li>
          <li>Core domain modules are intentionally deferred to Phases 2–4.</li>
        </ul>
      </div>
    </section>
  );
}
