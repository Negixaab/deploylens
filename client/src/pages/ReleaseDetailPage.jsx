import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, RefreshCw, Upload } from 'lucide-react';
import api from '../services/api.js';
import RiskBadge from '../components/RiskBadge.jsx';

export default function ReleaseDetailPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [recalculating, setRecalculating] = useState(false);

  const [csvFile, setCsvFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [csvError, setCsvError] = useState('');
  const [csvBusy, setCsvBusy] = useState(false);

  const loadRelease = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/releases/${id}`);
      setData(res.data?.data ?? null);
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Failed to load release details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadRelease();
  }, [loadRelease]);

  const handleRecalculate = async () => {
    setRecalculating(true);
    setError('');
    try {
      await api.post(`/releases/${id}/analyze`);
      await loadRelease();
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Recalculation failed.');
    } finally {
      setRecalculating(false);
    }
  };

  const handlePreviewCsv = async (e) => {
    e.preventDefault();
    if (!csvFile) return;
    setCsvError('');
    setPreview(null);
    setCsvBusy(true);
    try {
      const formData = new FormData();
      formData.append('file', csvFile);
      const res = await api.post(`/releases/${id}/report-preview`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setPreview(res.data?.data ?? null);
    } catch (err) {
      setCsvError(err?.response?.data?.error?.message || 'CSV validation failed.');
    } finally {
      setCsvBusy(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!csvFile) return;
    setCsvError('');
    setCsvBusy(true);
    try {
      const formData = new FormData();
      formData.append('file', csvFile);
      await api.post(`/releases/${id}/import-report`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setPreview(null);
      setCsvFile(null);
      await loadRelease();
    } catch (err) {
      setCsvError(err?.response?.data?.error?.message || 'CSV import failed.');
    } finally {
      setCsvBusy(false);
    }
  };

  if (loading) return <div className="text-sm text-zinc-400">Loading release assessment...</div>;
  if (error && !data) {
    return (
      <div className="rounded-lg border border-red-900/60 bg-red-950/30 p-4 text-sm text-red-300">
        {error}
      </div>
    );
  }

  const { release, latestAssessment: assessment, activeReport, failedCases = [] } = data || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            to="/releases"
            className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Releases</span>
          </Link>
          <h1 className="text-xl font-semibold text-zinc-100">
            {release?.name}{' '}
            <span className="font-mono text-sm text-zinc-400">({release?.version})</span>
          </h1>
          <p className="text-xs text-zinc-400">
            Project: {release?.project?.name || '—'} · Status (Set manually):{' '}
            <span className="text-zinc-200">{release?.status}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={handleRecalculate}
          disabled={recalculating}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 disabled:opacity-60"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${recalculating ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Recalculate</span>
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-900/60 bg-red-950/30 p-3 text-xs text-red-300">
          {error}
        </div>
      )}

      {assessment && (
        <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <RiskBadge
              rawScore={assessment.rawScore}
              minimumLevel={assessment.minimumLevel}
              effectiveLevel={assessment.effectiveLevel}
              isComplete={assessment.isComplete}
              gateApplied={assessment.gateApplied}
              gateReasons={assessment.gateReasons}
            />
            <div className="text-right text-xs text-zinc-400">
              <div>
                Evidence completeness:{' '}
                <span className="font-mono text-zinc-200">
                  {assessment.evidenceCompleteness?.known} / {assessment.evidenceCompleteness?.total}
                </span>
              </div>
              <div className="mt-0.5">
                Assessment #{assessment.assessmentVersion} · Ruleset v{assessment.rulesetVersion}
              </div>
            </div>
          </div>
          <p className="text-sm text-zinc-200 border-t border-zinc-800/80 pt-3">
            {assessment.recommendation}
          </p>
        </section>
      )}

      {assessment?.factors && (
        <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-zinc-800/90">
            <h2 className="text-sm font-medium text-zinc-200">Risk Factor Breakdown</h2>
          </div>
          <div className="divide-y divide-zinc-800/70">
            {assessment.factors.map((f) => (
              <div key={f.factorId} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-zinc-200">
                      {f.factorId}
                    </span>
                    <span className="rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 text-[10px] uppercase text-zinc-400">
                      {f.source}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400">{f.evidence}</p>
                </div>
                <span
                  className={`font-mono text-xs font-semibold ${
                    f.points > 0 ? 'text-amber-300' : 'text-zinc-400'
                  }`}
                >
                  +{f.points} pts
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {assessment?.recommendations?.length > 0 && (
        <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5 space-y-2.5">
          <h2 className="text-sm font-medium text-zinc-200">Actionable Recommendations</h2>
          <ul className="list-disc pl-5 space-y-1 text-xs text-zinc-300">
            {assessment.recommendations.map((rec) => (
              <li key={rec}>{rec}</li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-medium text-zinc-200">CSV Test Report Evidence</h2>
            <p className="text-xs text-zinc-400">
              Required headers: <code>test_name, status, duration_ms</code>. Optional:{' '}
              <code>error_message, test_file</code>.
            </p>
          </div>
          {activeReport?.isStale && (
            <span className="rounded-md border border-amber-800/70 bg-amber-950/60 px-2.5 py-1 text-xs font-medium text-amber-300">
              Outdated — re-import CSV
            </span>
          )}
        </div>

        {activeReport && (
          <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3 text-xs text-zinc-300 space-y-1">
            <div>
              Active report: <span className="font-mono text-zinc-100">{activeReport.filename}</span>
            </div>
            <div>
              Total: {activeReport.totalTests} · Passed: {activeReport.passedTests} · Failed:{' '}
              {activeReport.failedTests} · Skipped: {activeReport.skippedTests}
            </div>
            {failedCases.length > 0 && (
              <div className="pt-2 border-t border-zinc-800/80">
                <div className="text-zinc-400 mb-1">Failed tests:</div>
                <ul className="list-disc pl-4 space-y-0.5 text-red-300">
                  {failedCases.map((fc) => (
                    <li key={fc._id}>
                      {fc.testName}
                      {fc.errorMessage ? ` — ${fc.errorMessage}` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {csvError && (
          <div className="rounded-lg border border-red-900/60 bg-red-950/30 p-3 text-xs text-red-300">
            {csvError}
          </div>
        )}

        <form onSubmit={handlePreviewCsv} className="flex flex-wrap items-center gap-3">
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => {
              setCsvFile(e.target.files?.[0] ?? null);
              setPreview(null);
              setCsvError('');
            }}
            className="text-xs text-zinc-300 file:mr-3 file:rounded-lg file:border file:border-zinc-700 file:bg-zinc-800 file:px-3 file:py-1.5 file:text-xs file:text-zinc-200"
          />
          <button
            type="submit"
            disabled={!csvFile || csvBusy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700 disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{csvBusy ? 'Validating...' : 'Preview CSV'}</span>
          </button>
        </form>

        {preview && (
          <div className="rounded-lg border border-emerald-900/60 bg-emerald-950/20 p-4 space-y-3 text-xs">
            <div className="font-medium text-emerald-300">
              Preview ready: {preview.filename} ({preview.stats.totalTests} tests —{' '}
              {preview.stats.passedTests} passed, {preview.stats.failedTests} failed,{' '}
              {preview.stats.skippedTests} skipped)
            </div>
            <button
              type="button"
              onClick={handleConfirmImport}
              disabled={csvBusy}
              className="rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-medium text-zinc-950 hover:bg-zinc-200 disabled:opacity-60"
            >
              {csvBusy ? 'Importing...' : 'Confirm & Import Report'}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
