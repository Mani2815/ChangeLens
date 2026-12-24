import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { listProjects } from '../services/projectsApi.js';
import { extractApiErrorMessage, isAbortError } from '../services/apiClient.js';

const STORAGE_KEY = 'changelens_active_project_id';
const ProjectContext = createContext(null);

export function ProjectProvider({ children }) {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeProjectId, setActiveProjectIdState] = useState(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });

  const setActiveProjectId = useCallback((projectId) => {
    setActiveProjectIdState(projectId || '');
    try {
      if (projectId) {
        window.localStorage.setItem(STORAGE_KEY, projectId);
      } else {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors in restricted contexts.
    }
  }, []);

  const refreshProjects = useCallback(async (signal) => {
    setLoading(true);
    setError(null);
    try {
      const data = await listProjects({}, signal);
      setProjects(Array.isArray(data) ? data : []);
      return data;
    } catch (err) {
      if (isAbortError(err)) return null;
      setError(extractApiErrorMessage(err));
      return null;
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    refreshProjects(controller.signal);
    return () => controller.abort();
  }, [refreshProjects]);

  const value = useMemo(
    () => ({
      projects,
      loading,
      error,
      activeProjectId,
      setActiveProjectId,
      refreshProjects,
    }),
    [projects, loading, error, activeProjectId, setActiveProjectId, refreshProjects]
  );

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}

export function useProjects() {
  const ctx = useContext(ProjectContext);
  if (!ctx) {
    throw new Error('useProjects must be used inside ProjectProvider.');
  }
  return ctx;
}
