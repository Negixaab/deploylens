import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { FolderGit2, LayoutDashboard, LogOut, Rocket, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/projects', label: 'Projects', icon: FolderGit2 },
  { to: '/releases', label: 'Releases', icon: Rocket },
];

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col md:flex-row">
      <aside className="w-full md:w-60 shrink-0 border-b md:border-b-0 md:border-r border-zinc-800/90 bg-zinc-950 flex flex-col">
        <div className="flex items-center gap-2.5 px-5 py-4 border-b border-zinc-800/90">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-900 text-emerald-400">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-zinc-100">DeployLens</div>
            <div className="text-[11px] text-zinc-500">Release Readiness</div>
          </div>
        </div>

        <nav className="flex md:flex-col gap-1 p-3 overflow-x-auto" aria-label="Main navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition whitespace-nowrap ${
                  isActive
                    ? 'bg-zinc-800/90 text-zinc-100 border border-zinc-700/70'
                    : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto hidden md:flex items-center justify-between gap-2 border-t border-zinc-800/90 px-4 py-3">
          <div className="min-w-0">
            <div className="truncate text-xs font-medium text-zinc-200">{user?.name}</div>
            <div className="truncate text-[11px] text-zinc-500">{user?.email}</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Log out"
            className="rounded-lg border border-zinc-800 bg-zinc-900 p-2 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 transition"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="flex items-center justify-between border-b border-zinc-800/90 px-6 py-3.5 bg-zinc-950/80">
          <span className="text-xs text-zinc-400">
            Policy-based deployment risk analysis (heuristics, not safety guarantees)
          </span>
          <button
            type="button"
            onClick={handleLogout}
            className="md:hidden inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-300"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Logout</span>
          </button>
        </header>
        <main className="flex-1 p-6 max-w-6xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
