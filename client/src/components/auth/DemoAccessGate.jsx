import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ClipboardPaste, Eye, EyeOff, Lock } from 'lucide-react';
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
  publicDemoMode: false,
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
  const [publicDemoMode, setPublicDemoMode] = useState(false);
  const [initialHealth, setInitialHealth] = useState(null);
  const [keyInput, setKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [pasteFeedback, setPasteFeedback] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const lockDemo = useCallback(() => {
    clearDemoAccessKey();
    setKeyInput('');
    setShowKey(false);
    setPasteFeedback('');
    setError('');
    setStatus('locked');
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function checkGate() {
      try {
        const health = await fetchHealthStatus(controller.signal);
        const isPublicDemo = Boolean(health?.data?.publicDemoMode);
        const isProtected = !isPublicDemo && Boolean(health?.data?.accessProtected);
        setPublicDemoMode(isPublicDemo);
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
    setPasteFeedback('');
    setDemoAccessKey(candidate);

    try {
      await listProjects();
      setKeyInput('');
      setShowKey(false);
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

  const handlePasteKey = async () => {
    setError('');
    setPasteFeedback('');
    if (!navigator?.clipboard?.readText) {
      setError('Clipboard access is unavailable in this browser. Paste manually with Ctrl/Cmd+V.');
      return;
    }

    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (!text) {
        setError('Clipboard is empty. Copy the demo access key first.');
        return;
      }
      setKeyInput(text);
      setPasteFeedback('Access key pasted from clipboard. Press Enter or click Unlock Workspace.');
    } catch {
      setError('Clipboard permission was denied. Paste manually with Ctrl/Cmd+V.');
    }
  };

  const value = useMemo(
    () => ({ accessProtected, publicDemoMode, initialHealth, lockDemo }),
    [accessProtected, publicDemoMode, initialHealth, lockDemo]
  );

  if (status === 'checking') {
    return (
      <div className="min-h-screen bg-[#FAFAFA] flex items-center justify-center p-4">
        <LoadingState label="Checking workspace access..." />
      </div>
    );
  }

  if (status === 'locked') {
    return (
      <div className="min-h-screen bg-[#FAFAFA] flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md space-y-4">
          <div className="flex items-center justify-between text-xs">
            <Link
              to="/"
              className="inline-flex items-center gap-1 text-neutral-600 hover:text-[#111111] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Back to home
            </Link>
          </div>

          <Card className="w-full p-6 space-y-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-md bg-[#EA580C] text-white flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-base font-semibold text-[#111111]">ChangeLens Demo Access</h1>
                <p className="text-xs text-[#525252]">
                  This demo workspace is restricted to authorized reviewers.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <FormField
                id="demo-access-key"
                label="Access Key"
                required
                error={error}
                hint={pasteFeedback || 'Press Enter after entering the key to unlock.'}
              >
                <div className="relative flex items-center">
                  <input
                    id="demo-access-key"
                    type={showKey ? 'text' : 'password'}
                    autoComplete="off"
                    autoFocus
                    value={keyInput}
                    onChange={(e) => {
                      setKeyInput(e.target.value);
                      setError('');
                      setPasteFeedback('');
                    }}
                    placeholder="Enter demo access key"
                    aria-invalid={Boolean(error)}
                    className={`${inputClassName} pr-20`}
                  />
                  <div className="absolute right-1.5 flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => setShowKey((prev) => !prev)}
                      aria-label={showKey ? 'Hide access key' : 'Show access key'}
                      title={showKey ? 'Hide access key' : 'Show access key'}
                      className="p-1.5 rounded text-neutral-500 hover:bg-neutral-100 hover:text-[#111111] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
                    >
                      {showKey ? (
                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              </FormField>

              <div className="flex flex-col sm:flex-row gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handlePasteKey}
                  disabled={submitting}
                  className="sm:w-auto shrink-0"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" aria-hidden="true" />
                  Paste Access Key
                </Button>
                <Button type="submit" loading={submitting} className="flex-1">
                  Unlock Workspace
                </Button>
              </div>
            </form>

            <p className="text-[11px] text-[#525252] leading-relaxed">
              Synthetic demo data only. Access is enforced server-side on every protected API route;
              keys are held only in browser session storage for this tab.
            </p>
          </Card>
        </div>
      </div>
    );
  }

  return <DemoAccessContext.Provider value={value}>{children}</DemoAccessContext.Provider>;
}
