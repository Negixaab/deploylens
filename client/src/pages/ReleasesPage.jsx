import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Trash2 } from 'lucide-react';
import api from '../services/api.js';
import RiskBadge from '../components/RiskBadge.jsx';

function toNullableInt(val) {
  if (val === '' || val === null || val === undefined) return null;
  const num = Number(val);
  return Number.isNaN(num) ? null : num;
}

function toNullableBool(val) {
  if (val === 'true') return true;
  if (val === 'false') return false;
  return null;
}

export default function ReleasesPage() {
  const [releases, setReleases] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [levelFilter, setLevelFilter] = useState('');
  const [sort, setSort] = useState('newest');
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    name: '',
    project: '',
    version: '',
    status: 'draft',
    codeChanges: '',
    totalTests: '',
    failedTests: '',
    previousDeploymentFailures: '',
    unresolvedCriticalIssues: '',
    rollbackPlanAvailable: 'unknown',
    codeReviewApproved: 'unknown',
    releaseNotes: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [relRes, projRes] = await Promise.all([
        api.get('/releases', {
          params: {
            ...(q.trim() ? { q: q.trim() } : {}),
            ...(levelFilter ? { level: levelFilter } : {}),
            sort,
          },
        }),
        api.get('/projects'),
      ]);
      const loadedProjects = projRes.data?.data?.projects ?? [];
      setReleases(relRes.data?.data?.releases ?? []);
      setProjects(loadedProjects);
      setForm((prev) => ({
        ...prev,
        project: prev.project || loadedProjects[0]?._id || '',
      }));
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Failed to load releases.');
    } finally {
      setLoading(false);
    }
  }, [q, levelFilter, sort]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await api.post('/releases', {
        name: form.name.trim(),
        project: form.project,
        version: form.version.trim(),
        status: form.status,
        releaseNotes: form.releaseNotes.trim(),
        codeChanges: toNullableInt(form.codeChanges),
        totalTests: toNullableInt(form.totalTests),
        failedTests: toNullableInt(form.failedTests),
        previousDeploymentFailures: toNullableInt(form.previousDeploymentFailures),
        unresolvedCriticalIssues: toNullableInt(form.unresolvedCriticalIssues),
        rollbackPlanAvailable: toNullableBool(form.rollbackPlanAvailable),
        codeReviewApproved: toNullableBool(form.codeReviewApproved),
      });
      setShowForm(false);
      setForm({
        name: '',
        project: projects[0]?._id || '',
        version: '',
        status: 'draft',
        codeChanges: '',
        totalTests: '',
        failedTests: '',
        previousDeploymentFailures: '',
        unresolvedCriticalIssues: '',
        rollbackPlanAvailable: 'unknown',
        codeReviewApproved: 'unknown',
        releaseNotes: '',
      });
      await loadData();
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Unable to create release.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (rel) => {
    if (!window.confirm(`Delete release "${rel.name}" and its assessments?`)) return;
    setError('');
    try {
      await api.delete(`/releases/${rel._id}`);
      await loadData();
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Unable to delete release.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-zinc-100">Releases</h1>
          <p className="text-xs text-zinc-400">
            Create releases, enter evidence, and inspect risk assessments
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((s) => !s)}
          disabled={projects.length === 0}
          className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-medium text-zinc-950 hover:bg-zinc-200 disabled:opacity-50 transition"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{showForm ? 'Cancel' : 'Create Release'}</span>
        </button>
      </div>

      {projects.length === 0 && !loading && (
        <div className="rounded-lg border border-amber-900/50 bg-amber-950/30 p-3 text-xs text-amber-200">
          Create a project on the <Link to="/projects" className="underline">Projects</Link> page before creating a release.
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-900/60 bg-red-950/30 p-3 text-xs text-red-300">
          {error}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-4"
        >
          <h2 className="text-sm font-medium text-zinc-100">New Release</h2>
          <p className="text-xs text-zinc-400">
            Leave numeric fields blank or select &ldquo;Unknown&rdquo; when evidence is not yet available. Unknown values are never treated as safe.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label htmlFor="rel-project" className="block text-xs text-zinc-300 mb-1">Project *</label>
              <select
                id="rel-project"
                required
                value={form.project}
                onChange={(e) => setForm({ ...form, project: e.target.value })}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
              >
                {projects.map((p) => (
                  <option key={p._id} value={p._id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="rel-name" className="block text-xs text-zinc-300 mb-1">Release Name *</label>
              <input
                id="rel-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                placeholder="Checkout Hotfix"
              />
            </div>
            <div>
              <label htmlFor="rel-version" className="block text-xs text-zinc-300 mb-1">Version *</label>
              <input
                id="rel-version"
                type="text"
                required
                value={form.version}
                onChange={(e) => setForm({ ...form, version: e.target.value })}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                placeholder="v1.2.0"
              />
            </div>
            <div>
              <label htmlFor="rel-changes" className="block text-xs text-zinc-300 mb-1">
                Lines changed (added + deleted)
              </label>
              <input
                id="rel-changes"
                type="number"
                min={0}
                max={1000000}
                value={form.codeChanges}
                onChange={(e) => setForm({ ...form, codeChanges: e.target.value })}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                placeholder="Unknown"
              />
            </div>
            <div>
              <label htmlFor="rel-total-tests" className="block text-xs text-zinc-300 mb-1">Total tests</label>
              <input
                id="rel-total-tests"
                type="number"
                min={0}
                max={1000000}
                value={form.totalTests}
                onChange={(e) => setForm({ ...form, totalTests: e.target.value })}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                placeholder="Unknown"
              />
            </div>
            <div>
              <label htmlFor="rel-failed-tests" className="block text-xs text-zinc-300 mb-1">Failed tests</label>
              <input
                id="rel-failed-tests"
                type="number"
                min={0}
                max={1000000}
                value={form.failedTests}
                onChange={(e) => setForm({ ...form, failedTests: e.target.value })}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                placeholder="Unknown"
              />
            </div>
            <div>
              <label htmlFor="rel-prev-fail" className="block text-xs text-zinc-300 mb-1">
                Previous deployment failures
              </label>
              <input
                id="rel-prev-fail"
                type="number"
                min={0}
                max={1000000}
                value={form.previousDeploymentFailures}
                onChange={(e) => setForm({ ...form, previousDeploymentFailures: e.target.value })}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                placeholder="Unknown"
              />
            </div>
            <div>
              <label htmlFor="rel-crit" className="block text-xs text-zinc-300 mb-1">
                Unresolved critical issues
              </label>
              <input
                id="rel-crit"
                type="number"
                min={0}
                max={1000000}
                value={form.unresolvedCriticalIssues}
                onChange={(e) => setForm({ ...form, unresolvedCriticalIssues: e.target.value })}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                placeholder="Unknown"
              />
            </div>
            <div>
              <label htmlFor="rel-rollback" className="block text-xs text-zinc-300 mb-1">
                Rollback plan available
              </label>
              <select
                id="rel-rollback"
                value={form.rollbackPlanAvailable}
                onChange={(e) => setForm({ ...form, rollbackPlanAvailable: e.target.value })}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
              >
                <option value="unknown">Unknown</option>
                <option value="true">Yes</option>
                <option value="false">No</option>
              </select>
            </div>
            <div>
              <label htmlFor="rel-review" className="block text-xs text-zinc-300 mb-1">
                Code review approved
              </label>
              <select
                id="rel-review"
                value={form.codeReviewApproved}
                onChange={(e) => setForm({ ...form, codeReviewApproved: e.target.value })}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
              >
                <option value="unknown">Unknown</option>
                <option value="true">Yes</option>
                <option value="false">No</option>
              </select>
            </div>
            <div>
              <label htmlFor="rel-status" className="block text-xs text-zinc-300 mb-1">
                Status (Set manually)
              </label>
              <select
                id="rel-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
              >
                <option value="draft">draft</option>
                <option value="deployed">deployed</option>
                <option value="failed">failed</option>
                <option value="cancelled">cancelled</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-zinc-100 px-4 py-1.5 text-xs font-medium text-zinc-950 hover:bg-zinc-200 disabled:opacity-60"
            >
              {submitting ? 'Creating & Assessing...' : 'Create Release'}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-3.5 w-3.5 text-zinc-500 absolute left-3 top-2.5" aria-hidden="true" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search release name or version..."
            className="w-full rounded-lg border border-zinc-800 bg-zinc-900 pl-8 pr-3 py-1.5 text-xs text-zinc-100"
          />
        </div>
        <select
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value)}
          aria-label="Filter by risk level"
          className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200"
        >
          <option value="">All levels</option>
          <option value="Low">Low</option>
          <option value="Medium">Medium</option>
          <option value="High">High</option>
          <option value="Critical">Critical</option>
          <option value="insufficient">Insufficient evidence</option>
        </select>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          aria-label="Sort releases"
          className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200"
        >
          <option value="newest">Newest assessed</option>
          <option value="highest">Highest risk score</option>
        </select>
      </div>

      {loading ? (
        <div className="text-sm text-zinc-400">Loading releases...</div>
      ) : releases.length === 0 ? (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-8 text-center text-sm text-zinc-400">
          No releases found.
        </div>
      ) : (
        <div className="rounded-xl border border-zinc-800/90 bg-zinc-900/40 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-800/90 text-zinc-400 bg-zinc-950/50">
              <tr>
                <th className="px-4 py-3 font-medium">Release</th>
                <th className="px-4 py-3 font-medium">Project</th>
                <th className="px-4 py-3 font-medium">Version</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Risk Assessment</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {releases.map((rel) => (
                <tr key={rel._id} className="hover:bg-zinc-900/60">
                  <td className="px-4 py-3 font-medium text-zinc-100">
                    <Link to={`/releases/${rel._id}`} className="hover:underline">
                      {rel.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-zinc-400">{rel.project?.name || '—'}</td>
                  <td className="px-4 py-3 font-mono text-zinc-300">{rel.version}</td>
                  <td className="px-4 py-3">
                    <span className="rounded border border-zinc-700 bg-zinc-950 px-2 py-0.5 text-[11px] text-zinc-300">
                      {rel.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <RiskBadge
                      compact
                      rawScore={rel.latestSummary?.rawScore}
                      minimumLevel={rel.latestSummary?.minimumLevel}
                      effectiveLevel={rel.latestSummary?.effectiveLevel}
                      isComplete={rel.latestSummary?.isComplete}
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleDelete(rel)}
                      title="Delete release"
                      className="rounded p-1.5 text-zinc-400 hover:bg-red-950/60 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
