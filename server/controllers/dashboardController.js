import Project from '../models/Project.js';
import Release from '../models/Release.js';

export async function getDashboardStats(req, res) {
  const ownerId = req.user._id;

  const [totalProjects, releases] = await Promise.all([
    Project.countDocuments({ owner: ownerId }),
    Release.find({ owner: ownerId }).select('latestSummary').lean(),
  ]);

  let totalReleasesAnalyzed = 0;
  let lowCount = 0;
  let mediumCount = 0;
  let highCriticalCount = 0;
  let insufficientCount = 0;
  let completeScoreSum = 0;
  let completeScoreCount = 0;

  for (const rel of releases) {
    const s = rel.latestSummary;
    if (!s || !s.assessmentId) continue;

    totalReleasesAnalyzed += 1;
    if (s.effectiveLevel === 'Low') lowCount += 1;
    else if (s.effectiveLevel === 'Medium') mediumCount += 1;
    else if (s.effectiveLevel === 'High' || s.effectiveLevel === 'Critical') highCriticalCount += 1;
    else insufficientCount += 1;

    if (s.isComplete && typeof s.rawScore === 'number') {
      completeScoreSum += s.rawScore;
      completeScoreCount += 1;
    }
  }

  const averageCompleteScore =
    completeScoreCount > 0 ? Number((completeScoreSum / completeScoreCount).toFixed(1)) : null;

  res.status(200).json({
    success: true,
    data: {
      totalProjects,
      totalReleasesAnalyzed,
      lowCount,
      mediumCount,
      highCriticalCount,
      insufficientCount,
      averageCompleteScore,
    },
  });
}

export async function getRecentReleases(req, res) {
  const releases = await Release.find({ owner: req.user._id })
    .populate('project', 'name')
    .sort({ 'latestSummary.assessedAt': -1, createdAt: -1 })
    .limit(8)
    .lean();

  res.status(200).json({ success: true, data: { releases } });
}
