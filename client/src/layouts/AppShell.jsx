import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Eye,
  FolderKanban,
  GitBranch,
  GitPullRequest,
  LayoutDashboard,
  Lock,
  Menu,
  Server,
  X,
} from 'lucide-react';
import { useProjects } from '../context/ProjectContext.jsx';
import { useDemoAccess } from '../components/auth/DemoAccessGate.jsx';
import { fetchHealthStatus } from '../services/healthService.js';
import { isAbortError } from '../services/apiClient.js';

function HealthPill() {
  const { initialHealth } = useDemoAccess();
  const [state, setState] = useState(() => initialHealth || { status: 'loading', db: null });

  const checkHealth = useCallback((signal) => {
    setState((prev) => ({ status: 'loading', db: prev.db }));
    fetchHealthStatus(signal)
      .then((payload) => {
        setState({ status: 'ok', db: payload?.data?.database || 'unknown' });
      })
      .catch((error) => {
        if (isAbortError(error)) return;
        setState({ status: 'error', db: null });
      });
  }, []);

  useEffect(() => {
    if (initialHealth) {
      setState(initialHealth);
      return undefined;
    }
    const controller = new AbortController();
    checkHealth(controller.signal);
    return () => controller.abort();
  }, [initialHealth, checkHealth]);

  const baseBtn =
    'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]';

  if (state.status === 'loading') {
    return (
      <span className={`${baseBtn} border-[#E2E8F0] bg-slate-50 text-[#64748B]`}>
        <span className="w-1.5 h-1.5 rounded-full bg-slate-400" aria-hidden="true" />
        Checking API
      </span>
    );
  }

  if (state.status === 'error') {
    return (
      <button
        type="button"
        onClick={() => checkHealth()}
        title="Click to retry backend health check"
        aria-label="API unreachable. Click to retry health check."
        className={`${baseBtn} border-red-200 bg-red-50 text-red-700 hover:bg-red-100`}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626]" aria-hidden="true" />
        API Unreachable
      </button>
    );
  }

  const isConnected = state.db === 'connected';
  const dbLabel =
    state.db === 'connected'
      ? 'DB Connected'
      : state.db === 'not_configured'
        ? 'DB Not Configured'
        : `DB ${state.db}`;

  return (
    <button
      type="button"
      onClick={() => checkHealth()}
      title="Click to re-check backend and database status"
      aria-label={`${dbLabel}. Click to refresh health status.`}
      className={`${baseBtn} ${
        isConnected
          ? 'border-green-200 bg-green-50 text-green-700 hover:bg-green-100'
          : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
      }`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'bg-[#16A34A]' : 'bg-[#D97706]'}`}
        aria-hidden="true"
      />
      {dbLabel}
    </button>
  );
}

export function AppShell() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { projects, activeProjectId, setActiveProjectId } = useProjects();
  const { accessProtected, lockDemo } = useDemoAccess();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const selectedProjectId = projectId || activeProjectId;
  const activeProject = projects.find((item) => item._id === selectedProjectId) || null;

  useEffect(() => {
    if (projectId && projectId !== activeProjectId) {
      setActiveProjectId(projectId);
    }
  }, [projectId, activeProjectId, setActiveProjectId]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const handleProjectChange = (event) => {
    const nextId = event.target.value;
    setActiveProjectId(nextId);
    if (!nextId) {
      navigate('/projects');
      return;
    }

    const sectionMatch = location.pathname.match(
      /^\/projects\/[^/]+\/(overview|services|dependencies|changes)/
    );
    const section = sectionMatch ? sectionMatch[1] : 'overview';
    navigate(`/projects/${nextId}/${section}`);
  };

  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-2.5 px-2.5 py-2 rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] ${
      isActive
        ? 'bg-indigo-50 text-[#4F46E5]'
        : 'text-slate-600 hover:bg-slate-100 hover:text-[#0F172A]'
    }`;

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-14 px-4 flex items-center justify-between border-b border-[#E2E8F0]">
        <Link to="/" className="flex items-center gap-2.5 min-w-0">
          <div
            aria-hidden="true"
            className="w-7 h-7 rounded-md bg-[#4F46E5] text-white text-xs font-semibold flex items-center justify-center shrink-0"
          >
            CL
          </div>
          <span className="text-sm font-semibold tracking-tight text-[#0F172A] truncate">
            ChangeLens
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="md:hidden p-1 rounded text-slate-500 hover:bg-slate-100"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3 border-b border-[#E2E8F0]">
        <label
          htmlFor="sidebar-project-selector"
          className="block px-1 mb-1 text-[11px] font-medium uppercase tracking-wider text-slate-400"
        >
          Project
        </label>
        <select
          id="sidebar-project-selector"
          value={selectedProjectId || ''}
          onChange={handleProjectChange}
          className="w-full rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
        >
          <option value="">All Projects</option>
          {projects.map((proj) => (
            <option key={proj._id} value={proj._id}>
              {proj.name}
            </option>
          ))}
        </select>
      </div>

      <nav aria-label="Primary navigation" className="p-3 space-y-5 flex-1 overflow-y-auto">
        <div>
          <p className="px-2.5 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Workspace
          </p>
          <div className="space-y-0.5">
            <NavLink to="/projects" end className={navLinkClass}>
              <FolderKanban className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Projects</span>
            </NavLink>
            <NavLink to="/demo" className={navLinkClass}>
              <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Demo Preview</span>
            </NavLink>
          </div>
        </div>

        {selectedProjectId && (
          <div>
            <p className="px-2.5 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400 truncate">
              {activeProject ? activeProject.name : 'Active Project'}
            </p>
            <div className="space-y-0.5">
              <NavLink to={`/projects/${selectedProjectId}/overview`} className={navLinkClass}>
                <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Overview</span>
              </NavLink>
              <NavLink to={`/projects/${selectedProjectId}/services`} className={navLinkClass}>
                <Server className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Service Catalog</span>
              </NavLink>
              <NavLink to={`/projects/${selectedProjectId}/dependencies`} className={navLinkClass}>
                <GitBranch className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Dependency Graph</span>
              </NavLink>
              <NavLink to={`/projects/${selectedProjectId}/changes`} className={navLinkClass}>
                <GitPullRequest className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Change Requests</span>
              </NavLink>
            </div>
          </div>
        )}
      </nav>

      <div className="px-4 py-3 border-t border-[#E2E8F0] flex items-center justify-between gap-2 text-[11px] text-[#64748B]">
        <span className="truncate">
          {accessProtected ? 'Restricted demo' : 'Single-workspace prototype'}
        </span>
        {accessProtected && (
          <button
            type="button"
            onClick={lockDemo}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-[#4F46E5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] rounded px-1 py-0.5 shrink-0"
          >
            <Lock className="w-3 h-3" aria-hidden="true" />
            Lock
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex">
      {/* Desktop sidebar */}
      <aside className="hidden md:block w-60 shrink-0 bg-white border-r border-[#E2E8F0] sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile sidebar drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-64 max-w-[85vw] bg-white border-r border-[#E2E8F0] h-full shadow-lg">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 px-4 sm:px-6 bg-white border-b border-[#E2E8F0] flex items-center justify-between gap-3 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden p-1.5 rounded-md text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-medium text-[#0F172A] truncate">
                {activeProject ? activeProject.name : 'Projects'}
              </span>
              {activeProject && (
                <span className="hidden sm:inline text-xs font-mono text-[#64748B]">
                  rev {activeProject.graphRevision}
                </span>
              )}
            </div>
          </div>

          <HealthPill />
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
