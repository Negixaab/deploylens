import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, FolderGit2, HelpCircle, Plus, Rocket } from 'lucide-react';
import api from '../services/api.js';
import RiskBadge from '../components/RiskBadge.jsx';

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [statsRes, recentRes] = await Promise.all([
          api.get('/dashboard/stats'),
          api.get('/dashboard/recent-releases'),
        ]);
        if (!active) return;
        setStats(statsRes.data?.data ?? null);
        setRecent(recentRes.data?.data?.releases ?? []);
      } catch (err) {
        if (!active) return;
        setError(err?.response?.data?.error?.message || 'Failed to load dashboard data.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <div className="text-sm text-zinc-400">Loading dashboard...</div>;
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-900/60 bg-red-950/30 p-4 text-sm text-red-300">
        {error}
      </div>
    );
  }

  const cards = [
    { label: 'Total Projects', value: stats?.totalProjects ?? 0, icon: FolderGit2, tone: 'text-zinc-200' },
    { label: 'Releases Analyzed', value: stats?.totalReleasesAnalyzed ?? 0, icon: Rocket, tone: 'text-zinc-200' },
    { label: 'Low Risk', value: stats?.lowCount ?? 0, icon: CheckCircle2, tone: 'text-emerald-400' },
    { label: 'High & Critical', value: stats?.highCriticalCount ?? 0, icon: AlertTriangle, tone: 'text-red-400' },
    { label: 'Insufficient Evidence', value: stats?.insufficientCount ?? 0, icon: HelpCircle, tone: 'text-zinc-400' },
    {
      label: 'Avg Complete Score',
      value: stats?.averageCompleteScore !== null && stats?.averageCompleteScore !== undefined
        ? `${stats.averageCompleteScore} / 100`
        : 'Not enough data',
      icon: Rocket,
      tone: 'text-zinc-100',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-zinc-100">Overview</h1>
          <p className="text-xs text-zinc-400">
            Real-time release readiness summary from persisted assessments
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New Project</span>
          </Link>
          <Link
            to="/releases"
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-medium text-zinc-950 hover:bg-zinc-200 transition"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New Release</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map(({ label, value, icon: Icon, tone }) => (
          <div
            key={label}
            className="rounded-xl border border-zinc-800/90 bg-zinc-900/50 p-4 flex items-center justify-between"
          >
            <div>
              <p className="text-xs text-zinc-400">{label}</p>
              <p className={`mt-1 text-xl font-semibold ${tone}`}>{value}</p>
            </div>
            <Icon className="h-5 w-5 text-zinc-600" aria-hidden="true" />
          </div>
        ))}
      </div>

      <section className="rounded-xl border border-zinc-800/90 bg-zinc-900/40 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-800/90">
          <h2 className="text-sm font-medium text-zinc-200">Recent Releases</h2>
          <Link to="/releases" className="text-xs text-zinc-400 hover:text-zinc-200">
            View all
          </Link>
        </div>

        {recent.length === 0 ? (
          <div className="p-8 text-center text-sm text-zinc-400">
            No releases yet. Create a project and add your first release to see risk assessments here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-800/90 text-zinc-400 bg-zinc-950/50">
                <tr>
                  <th className="px-5 py-3 font-medium">Release</th>
                  <th className="px-5 py-3 font-medium">Project</th>
                  <th className="px-5 py-3 font-medium">Version</th>
                  <th className="px-5 py-3 font-medium">Risk Assessment</th>
                  <th className="px-5 py-3 font-medium">Assessed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {recent.map((rel) => (
                  <tr key={rel._id} className="hover:bg-zinc-900/60">
                    <td className="px-5 py-3 font-medium text-zinc-100">
                      <Link to={`/releases/${rel._id}`} className="hover:underline">
                        {rel.name}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-zinc-400">{rel.project?.name || '—'}</td>
                    <td className="px-5 py-3 font-mono text-zinc-300">{rel.version}</td>
                    <td className="px-5 py-3">
                      <RiskBadge
                        compact
                        rawScore={rel.latestSummary?.rawScore}
                        minimumLevel={rel.latestSummary?.minimumLevel}
                        effectiveLevel={rel.latestSummary?.effectiveLevel}
                        isComplete={rel.latestSummary?.isComplete}
                      />
                    </td>
                    <td className="px-5 py-3 text-zinc-400">
                      {rel.latestSummary?.assessedAt
                        ? new Date(rel.latestSummary.assessedAt).toLocaleDateString()
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
