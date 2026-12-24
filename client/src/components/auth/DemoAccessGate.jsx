import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Lock } from 'lucide-react';
import { fetchHealthStatus } from '../../services/healthService.js';
import {
  clearDemoAccessKey,
  DEMO_UNAUTHORIZED_EVENT,
  extractApiErrorMessage,
  getDemoAccessKey,
  isAbortError,
  setDemoAccessKey,
} from '../../services/apiClient.js';
import { listProjects } from '../../services/projectsApi.js';
import { Button, Card, FormField, LoadingState, inputClassName } from '../ui/index.jsx';

const DemoAccessContext = createContext({
  accessProtected: false,
  initialHealth: null,
  lockDemo: () => {},
});

export function useDemoAccess() {
  return useContext(DemoAccessContext);
}

/**
 * Minimal restricted-demo access gate.
 * - When backend reports accessProtected=false (local dev without DEMO_ACCESS_KEY), renders children immediately.
 * - When backend reports accessProtected=true (production demo), requires a valid access key
 *   verified directly by the backend before unlocking the workspace.
 * - Never embeds or reads secrets from VITE_* build variables.
 */
export function DemoAccessGate({ children }) {
  const [status, setStatus] = useState('checking'); // checking | open | locked
  const [accessProtected, setAccessProtected] = useState(false);
  const [initialHealth, setInitialHealth] = useState(null);
  const [keyInput, setKeyInput] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const lockDemo = useCallback(() => {
    clearDemoAccessKey();
    setKeyInput('');
    setError('');
    setStatus('locked');
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function checkGate() {
      try {
        const health = await fetchHealthStatus(controller.signal);
        const isProtected = Boolean(health?.data?.accessProtected);
        setAccessProtected(isProtected);
        setInitialHealth({ status: 'ok', db: health?.data?.database || 'unknown' });

        if (!isProtected) {
          setStatus('open');
          return;
        }

        const existingKey = getDemoAccessKey();
        if (!existingKey) {
          setStatus('locked');
          return;
        }

        try {
          await listProjects({}, controller.signal);
          if (!controller.signal.aborted) {
            setStatus('open');
          }
        } catch (err) {
          if (isAbortError(err)) return;
          clearDemoAccessKey();
          setStatus('locked');
        }
      } catch (err) {
        if (isAbortError(err)) return;
        // If health endpoint is unreachable, allow the workspace shell to render its offline state.
        setAccessProtected(false);
        setInitialHealth({ status: 'error', db: null });
        setStatus('open');
      }
    }

    checkGate();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      setAccessProtected(true);
      setStatus('locked');
      setError('Session locked. Enter a valid demo access key to continue.');
    };

    window.addEventListener(DEMO_UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => window.removeEventListener(DEMO_UNAUTHORIZED_EVENT, handleUnauthorized);
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const candidate = keyInput.trim();
    if (!candidate) {
      setError('Enter the demo access key provided for this workspace.');
      return;
    }

    setSubmitting(true);
    setError('');
    setDemoAccessKey(candidate);

    try {
      await listProjects();
      setKeyInput('');
      setStatus('open');
    } catch (err) {
      clearDemoAccessKey();
      setError(
        err?.response?.status === 401
          ? 'Invalid demo access key. Please check and try again.'
          : extractApiErrorMessage(err)
      );
    } finally {
      setSubmitting(false);
    }
  };

  const value = useMemo(
    () => ({ accessProtected, initialHealth, lockDemo }),
    [accessProtected, initialHealth, lockDemo]
  );

  if (status === 'checking') {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <LoadingState label="Checking workspace access..." />
      </div>
    );
  }

  if (status === 'locked') {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <Card className="w-full max-w-md p-6 space-y-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-[#4F46E5] text-white flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-base font-semibold text-[#0F172A]">ChangeLens Demo Access</h1>
              <p className="text-xs text-[#64748B]">
                This demo workspace is restricted to authorized reviewers.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <FormField id="demo-access-key" label="Access Key" required error={error}>
              <input
                id="demo-access-key"
                type="password"
                autoComplete="off"
                value={keyInput}
                onChange={(e) => {
                  setKeyInput(e.target.value);
                  setError('');
                }}
                placeholder="Enter demo access key"
                aria-invalid={Boolean(error)}
                className={inputClassName}
              />
            </FormField>

            <Button type="submit" loading={submitting} className="w-full">
              Unlock Workspace
            </Button>
          </form>

          <p className="text-[11px] text-[#64748B] leading-relaxed">
            Synthetic demo data only. Access is enforced server-side on every protected API route;
            keys are held only in browser session storage for this tab.
          </p>
        </Card>
      </div>
    );
  }

  return <DemoAccessContext.Provider value={value}>{children}</DemoAccessContext.Provider>;
}
