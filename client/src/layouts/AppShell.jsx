import { NavLink, Outlet } from 'react-router-dom';

const navItems = [{ to: '/', label: 'System Status' }];

export function AppShell() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col md:flex-row">
      <aside
        aria-label="Primary navigation"
        className="w-full md:w-64 shrink-0 bg-white border-b md:border-b-0 md:border-r border-slate-200 flex flex-col"
      >
        <div className="h-14 px-5 flex items-center gap-2.5 border-b border-slate-200">
          <div
            aria-hidden="true"
            className="w-7 h-7 rounded-md bg-indigo-600 text-white text-xs font-semibold flex items-center justify-center"
          >
            CL
          </div>
          <div className="leading-tight">
            <span className="block text-sm font-semibold tracking-tight text-slate-900">
              ChangeLens
            </span>
            <span className="block text-[11px] text-slate-500">Workspace Initialization</span>
          </div>
        </div>

        <nav className="p-3 flex-1">
          <p className="px-2.5 pb-2 text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Platform
          </p>
          <ul className="space-y-1">
            {navItems.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end
                  className={({ isActive }) =>
                    `block px-2.5 py-2 rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      isActive
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="p-4 border-t border-slate-200 text-xs text-slate-500 hidden md:block">
          Phase 1 Foundation
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 px-6 bg-white border-b border-slate-200 flex items-center justify-between">
          <h1 className="text-sm font-semibold text-slate-900">ChangeLens</h1>
          <span className="text-xs text-slate-500 font-mono">API v0.1</span>
        </header>

        <main className="flex-1 p-6 max-w-4xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
