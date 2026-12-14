const LEVEL_STYLES = {
  Low: 'border-emerald-800/70 bg-emerald-950/60 text-emerald-300',
  Medium: 'border-amber-800/70 bg-amber-950/60 text-amber-300',
  High: 'border-orange-800/70 bg-orange-950/60 text-orange-300',
  Critical: 'border-red-800/70 bg-red-950/60 text-red-300',
  Insufficient: 'border-zinc-700 bg-zinc-800/80 text-zinc-300',
};

export default function RiskBadge({
  rawScore,
  minimumLevel,
  effectiveLevel,
  isComplete,
  gateApplied,
  gateReasons = [],
  compact = false,
}) {
  if (rawScore === null || rawScore === undefined) {
    return (
      <span className="inline-flex items-center rounded-md border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-xs font-medium text-zinc-400">
        Not assessed
      </span>
    );
  }

  const label = effectiveLevel ?? 'Insufficient evidence';
  const badgeStyle = LEVEL_STYLES[effectiveLevel ?? 'Insufficient'];
  const scoreText = isComplete ? `${rawScore} / 100` : `At least ${rawScore} / 100`;

  if (compact) {
    return (
      <div className="inline-flex flex-wrap items-center gap-2">
        <span className="font-mono text-xs text-zinc-200">{scoreText}</span>
        <span className={`rounded-md border px-2 py-0.5 text-xs font-medium ${badgeStyle}`}>
          {label}
        </span>
        {!isComplete && effectiveLevel && (
          <span className="rounded-md border border-zinc-700 bg-zinc-800/60 px-1.5 py-0.5 text-[11px] text-zinc-300">
            Incomplete
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="font-mono text-2xl font-semibold text-zinc-100">{scoreText}</span>
        <span className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${badgeStyle}`}>
          {label}
        </span>
        {!isComplete && effectiveLevel && (
          <span className="rounded-md border border-zinc-700 bg-zinc-800/80 px-2 py-0.5 text-xs text-zinc-300">
            Incomplete
          </span>
        )}
        {!isComplete && !effectiveLevel && minimumLevel && (
          <span className="rounded-md border border-zinc-700 bg-zinc-800/80 px-2 py-0.5 text-xs text-zinc-300">
            Known minimum: {minimumLevel}
          </span>
        )}
      </div>
      {gateApplied && gateReasons.length > 0 && (
        <p className="text-xs text-amber-300/90">
          Raised from Low because of {gateReasons.join(' and ')}
        </p>
      )}
    </div>
  );
}
