import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import api from '../services/api.js';

export default function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [techStackText, setTechStackText] = useState('');
  const [repositoryUrl, setRepositoryUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/projects');
      setProjects(res.data?.data?.projects ?? []);
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Failed to load projects.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setTechStackText('');
    setRepositoryUrl('');
    setShowForm(false);
  };

  const startEdit = (proj) => {
    setEditingId(proj._id);
    setName(proj.name);
    setDescription(proj.description || '');
    setTechStackText((proj.techStack || []).join(', '));
    setRepositoryUrl(proj.repositoryUrl || '');
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    const payload = {
      name: name.trim(),
      description: description.trim(),
      techStack: techStackText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      repositoryUrl: repositoryUrl.trim(),
    };
    try {
      if (editingId) {
        await api.put(`/projects/${editingId}`, payload);
      } else {
        await api.post('/projects', payload);
      }
      resetForm();
      await loadProjects();
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Unable to save project.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (proj) => {
    if (!window.confirm(`Delete project "${proj.name}"?`)) return;
    setError('');
    try {
      await api.delete(`/projects/${proj._id}`);
      await loadProjects();
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Unable to delete project.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-zinc-100">Projects</h1>
          <p className="text-xs text-zinc-400">Register software projects to track releases</p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (showForm) resetForm();
            else setShowForm(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-medium text-zinc-950 hover:bg-zinc-200 transition"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{showForm ? 'Cancel' : 'Create Project'}</span>
        </button>
      </div>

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
          <h2 className="text-sm font-medium text-zinc-100">
            {editingId ? 'Edit Project' : 'New Project'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="proj-name" className="block text-xs font-medium text-zinc-300 mb-1">
                Project Name *
              </label>
              <input
                id="proj-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                placeholder="Billing Service"
              />
            </div>
            <div>
              <label htmlFor="proj-stack" className="block text-xs font-medium text-zinc-300 mb-1">
                Tech Stack (comma-separated)
              </label>
              <input
                id="proj-stack"
                type="text"
                value={techStackText}
                onChange={(e) => setTechStackText(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                placeholder="Node.js, Express, MongoDB"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="proj-desc" className="block text-xs font-medium text-zinc-300 mb-1">
                Description
              </label>
              <textarea
                id="proj-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                placeholder="Core payments and invoicing API"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="proj-repo" className="block text-xs font-medium text-zinc-300 mb-1">
                Repository URL (optional)
              </label>
              <input
                id="proj-repo"
                type="url"
                value={repositoryUrl}
                onChange={(e) => setRepositoryUrl(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                placeholder="https://github.com/org/repo"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-zinc-100 px-4 py-1.5 text-xs font-medium text-zinc-950 hover:bg-zinc-200 disabled:opacity-60"
            >
              {submitting ? 'Saving...' : editingId ? 'Save Changes' : 'Create Project'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="text-sm text-zinc-400">Loading projects...</div>
      ) : projects.length === 0 ? (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-8 text-center text-sm text-zinc-400">
          No projects created yet. Click &ldquo;Create Project&rdquo; to get started.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((proj) => (
            <div
              key={proj._id}
              className="rounded-xl border border-zinc-800/90 bg-zinc-900/50 p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-zinc-100">{proj.name}</h3>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => startEdit(proj)}
                      title="Edit project"
                      className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(proj)}
                      title="Delete project"
                      className="rounded p-1.5 text-zinc-400 hover:bg-red-950/60 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                {proj.description && (
                  <p className="mt-1 text-xs text-zinc-400">{proj.description}</p>
                )}
                {proj.techStack?.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {proj.techStack.map((tech) => (
                      <span
                        key={tech}
                        className="rounded border border-zinc-700/80 bg-zinc-950 px-2 py-0.5 text-[11px] text-zinc-300"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              {proj.repositoryUrl && (
                <a
                  href={proj.repositoryUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-zinc-400 underline hover:text-zinc-200 truncate"
                >
                  {proj.repositoryUrl}
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
