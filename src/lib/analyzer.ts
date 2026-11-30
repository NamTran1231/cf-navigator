import { CORE_TAGS, ROADMAP_NODES } from '../data/roadmap';
import {
  CFProblem,
  CFSubmission,
  CFUser,
  RecommendationFilter,
  RecommendationResult,
  RoadmapNodeProgress,
  TagStat,
  UpsolveItem,
  UserProfileAnalysis,
} from '../types';
import { getProblemKey, getProblemUrl } from './cfApi';
import { ProblemStartMap } from './solveTimerStore';

function toLocalDayKey(unixSeconds: number): string {
  const d = new Date(unixSeconds * 1000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Codeforces / IRT logistic solve probability:
 * P(solve) = 1 / (1 + 10^((R_problem - R_user) / 400))
 */
export function solveProbability(userRating: number, problemRating: number): number {
  return 1 / (1 + Math.pow(10, (problemRating - userRating) / 400));
}

export function analyzeProfile(
  user: CFUser,
  submissions: CFSubmission[],
  problemStartTimes: ProblemStartMap = {}
): UserProfileAnalysis {
  const isUnrated = !user.rating || user.rating <= 0;
  const effectiveRating = isUnrated ? 800 : Math.max(800, user.rating!);
  const nowSec = Math.floor(Date.now() / 1000);

  const solvedMap = new Map<string, CFProblem>();
  const failedMap = new Map<
    string,
    { problem: CFProblem; count: number; lastTime: number; lastVerdict: string }
  >();

  const tagSolvedSet = new Map<string, Set<string>>();
  const tagSolvedRatings = new Map<string, number[]>();
  const tagFailCount = new Map<string, number>();
  const tagLastSolvedSec = new Map<string, number>();

  for (const tag of CORE_TAGS) {
    tagSolvedSet.set(tag, new Set());
    tagSolvedRatings.set(tag, []);
    tagFailCount.set(tag, 0);
  }

  const solvedDays = new Set<string>();
  const todayKey = toLocalDayKey(nowSec);
  const solvedTodayKeys = new Set<string>();

  for (const sub of submissions) {
    const key = getProblemKey(sub.problem);
    const verdict = sub.verdict || 'UNKNOWN';
    const tags = sub.problem.tags || [];

    if (verdict === 'OK') {
      const dayKey = toLocalDayKey(sub.creationTimeSeconds);
      solvedDays.add(dayKey);
      if (dayKey === todayKey) {
        solvedTodayKeys.add(key);
      }

      for (const tag of tags) {
        const prev = tagLastSolvedSec.get(tag) ?? 0;
        if (sub.creationTimeSeconds > prev) {
          tagLastSolvedSec.set(tag, sub.creationTimeSeconds);
        }
      }

      if (!solvedMap.has(key)) {
        solvedMap.set(key, sub.problem);
        for (const tag of tags) {
          if (!tagSolvedSet.has(tag)) tagSolvedSet.set(tag, new Set());
          if (!tagSolvedRatings.has(tag)) tagSolvedRatings.set(tag, []);
          tagSolvedSet.get(tag)!.add(key);
          if (sub.problem.rating) {
            tagSolvedRatings.get(tag)!.push(sub.problem.rating);
          }
        }
      }
    } else if (verdict !== 'TESTING' && verdict !== 'COMPILATION_ERROR') {
      for (const tag of tags) {
        tagFailCount.set(tag, (tagFailCount.get(tag) || 0) + 1);
      }
      const existing = failedMap.get(key);
      if (!existing) {
        failedMap.set(key, {
          problem: sub.problem,
          count: 1,
          lastTime: sub.creationTimeSeconds,
          lastVerdict: verdict,
        });
      } else {
        existing.count += 1;
        if (sub.creationTimeSeconds > existing.lastTime) {
          existing.lastTime = sub.creationTimeSeconds;
          existing.lastVerdict = verdict;
        }
      }
    }
  }

  // Rating distribution (800 to 3500)
  const ratingDistribution: Record<number, number> = {};
  for (const prob of solvedMap.values()) {
    if (!prob.rating) continue;
    const bucket = Math.min(3500, Math.max(800, prob.rating));
    ratingDistribution[bucket] = (ratingDistribution[bucket] || 0) + 1;
  }

  // ---------------------------------------------------------------------------
  // Elo / IRT Chronological Skill Replay (Global + Per-Tag Ratings + Uncertainty)
  // ---------------------------------------------------------------------------
  const problemEvents = new Map<
    string,
    {
      key: string;
      rating: number;
      tags: string[];
      solved: boolean;
      isTimedAc: boolean;
      firstAttemptTime: number;
      firstAcTime: number | null;
      wrongBeforeAc: number;
    }
  >();

  const chronoSubs = [...submissions].sort(
    (a, b) => a.creationTimeSeconds - b.creationTimeSeconds
  );

  for (const sub of chronoSubs) {
    if (!sub.problem.rating) continue;
    const verdict = sub.verdict || 'UNKNOWN';
    if (verdict === 'TESTING' || verdict === 'COMPILATION_ERROR') continue;

    const key = getProblemKey(sub.problem);
    const bucket = Math.min(3500, Math.max(800, sub.problem.rating));
    let ev = problemEvents.get(key);
    if (!ev) {
      ev = {
        key,
        rating: bucket,
        tags: sub.problem.tags || [],
        solved: false,
        isTimedAc: false,
        firstAttemptTime: sub.creationTimeSeconds,
        firstAcTime: null,
        wrongBeforeAc: 0,
      };
      problemEvents.set(key, ev);
    }

    if (verdict === 'OK') {
      const pType = sub.author?.participantType;
      if (pType === 'CONTESTANT' || pType === 'VIRTUAL') {
        ev.isTimedAc = true;
      }
      if (!ev.solved) {
        ev.solved = true;
        ev.firstAcTime = sub.creationTimeSeconds;
      }
    } else if (!ev.solved) {
      ev.wrongBeforeAc += 1;
    }
  }

  const orderedEvents = Array.from(problemEvents.values()).sort(
    (a, b) => (a.firstAcTime ?? a.firstAttemptTime) - (b.firstAcTime ?? b.firstAttemptTime)
  );

  let globalElo = 800;
  let globalSigma = 180; // Glicko-style uncertainty
  let lastEventSec = orderedEvents[0]?.firstAttemptTime ?? nowSec;

  const tagElo = new Map<string, number>();
  const tagSigma = new Map<string, number>();
  for (const tag of CORE_TAGS) {
    tagElo.set(tag, 800);
    tagSigma.set(tag, 180);
  }

  let trackedSolveCount = 0;
  let trackedMinutesSum = 0;

  for (const ev of orderedEvents) {
    const eventTime = ev.firstAcTime ?? ev.firstAttemptTime;
    const gapDays = Math.max(0, (eventTime - lastEventSec) / 86400);
    if (gapDays > 7) {
      globalSigma = Math.min(180, globalSigma + (gapDays - 7) * 0.55);
    }
    lastEventSec = eventTime;

    // Outcome score S in [0, 1] accounting for retries AND true tracked total solve time
    let score = 0;
    if (ev.solved) {
      if (ev.wrongBeforeAc === 0) score = 1.0;
      else if (ev.wrongBeforeAc <= 2) score = 0.88;
      else if (ev.wrongBeforeAc <= 4) score = 0.75;
      else score = 0.62;

      // Prefer exact local open-to-AC duration when opened through CF Navigator (valid if <= 12h)
      const openedAt = problemStartTimes[ev.key];
      let totalSolveMin: number | null = null;
      if (openedAt && ev.firstAcTime && ev.firstAcTime >= openedAt) {
        const diffMin = (ev.firstAcTime - openedAt) / 60;
        if (diffMin <= 720) {
          totalSolveMin = diffMin;
          trackedSolveCount += 1;
          trackedMinutesSum += diffMin;
        }
      }

      if (totalSolveMin !== null) {
        // True total solve-time calibration:
        // <= 25 min: fast & clean (keep full score)
        // 25..45 min: solid sweet-spot solve (-0.04)
        // 45..90 min: slow / needed hints (-0.16)
        // > 90 min: heavy struggle / likely editorial (-0.28)
        if (totalSolveMin > 90) {
          score = Math.max(0.5, score - 0.28);
        } else if (totalSolveMin > 45) {
          score = Math.max(0.55, score - 0.16);
        } else if (totalSolveMin > 25) {
          score = Math.max(0.6, score - 0.04);
        }
      } else {
        // Fallback: gap between first submission and first AC
        const elapsedMin =
          ev.firstAcTime !== null ? (ev.firstAcTime - ev.firstAttemptTime) / 60 : 0;
        if (elapsedMin > 120) {
          score = Math.max(0.55, score - 0.08);
        }
      }
    }

    const timedWeight = ev.isTimedAc ? 1.5 : 1.0;
    const attemptWeight = ev.solved ? 1.0 : 0.42;
    const kGlobal = Math.max(14, Math.min(46, globalSigma * 0.28)) * timedWeight * attemptWeight;

    const expectedGlobal = solveProbability(globalElo, ev.rating);
    globalElo = Math.max(800, Math.min(3500, globalElo + kGlobal * (score - expectedGlobal)));

    if (ev.solved) {
      globalSigma = Math.max(45, globalSigma * 0.965);
    }

    // Per-tag Elo updates
    for (const tag of ev.tags) {
      if (!tagElo.has(tag)) continue;
      const curTagR = tagElo.get(tag)!;
      const curTagS = tagSigma.get(tag)!;
      const kTag = Math.max(16, Math.min(50, curTagS * 0.3)) * timedWeight * attemptWeight;
      const expectedTag = solveProbability(curTagR, ev.rating);
      const nextTagR = Math.max(800, Math.min(3500, curTagR + kTag * (score - expectedTag)));
      tagElo.set(tag, nextTagR);
      if (ev.solved) {
        tagSigma.set(tag, Math.max(55, curTagS * 0.95));
      }
    }
  }

  // Account for inactivity since the user's most recent submission
  const idleDays = orderedEvents.length > 0 ? Math.max(0, (nowSec - lastEventSec) / 86400) : 0;
  if (idleDays > 14) {
    globalSigma = Math.min(180, globalSigma + (idleDays - 14) * 0.6);
  }

  const practiceRating = Math.round(globalElo / 10) * 10;
  const eloUncertainty = Math.round(globalSigma);

  // Soft editorial guard relative to official contest rating (if rated)
  const contestBase = Math.floor(effectiveRating / 100) * 100;
  let hybridRating = practiceRating;
  if (!isUnrated) {
    const minBound = Math.max(800, contestBase - 100);
    const maxBound = Math.min(3500, contestBase + 400);
    hybridRating = Math.max(minBound, Math.min(maxBound, practiceRating));
  }

  const avgTrackedMinutes =
    trackedSolveCount > 0 ? Math.round(trackedMinutesSum / trackedSolveCount) : null;

  const hybridSummary = `Elo *${practiceRating} ± ${eloUncertainty}${
    avgTrackedMinutes !== null ? ` · avg ${avgTrackedMinutes}m/solve (${trackedSolveCount})` : ''
  }${idleDays >= 21 ? ` · ${Math.round(idleDays)}d idle` : ''}`;

  // Upsolve Queue
  const upsolveQueue: UpsolveItem[] = [];
  for (const [key, info] of failedMap.entries()) {
    if (!solvedMap.has(key) && info.problem.contestId) {
      upsolveQueue.push({
        key,
        problem: info.problem,
        failedCount: info.count,
        lastAttemptSeconds: info.lastTime,
        lastVerdict: info.lastVerdict,
      });
    }
  }
  upsolveQueue.sort((a, b) => b.lastAttemptSeconds - a.lastAttemptSeconds);

  // Tag Mastery, Per-Tag Elo & Spaced-Repetition Weakness Scoring
  const allTags = new Set<string>([...CORE_TAGS, ...tagSolvedSet.keys()]);
  const tagStats: TagStat[] = [];

  for (const tag of allTags) {
    const solved = tagSolvedSet.get(tag)?.size || 0;
    const failedAttempts = tagFailCount.get(tag) || 0;
    const totalAttempts = solved + failedAttempts;
    const acceptanceRate = totalAttempts > 0 ? Math.round((solved / totalAttempts) * 100) : 0;
    const ratings = tagSolvedRatings.get(tag) || [];
    const avgSolvedRating =
      ratings.length > 0
        ? Math.round(ratings.reduce((a, b) => a + b, 0) / ratings.length)
        : 0;

    const estimatedRating = Math.round((tagElo.get(tag) ?? 800) / 10) * 10;
    const lastSec = tagLastSolvedSec.get(tag);
    const daysSinceLastSolved = lastSec ? Math.max(0, Math.floor((nowSec - lastSec) / 86400)) : null;

    const isCore = CORE_TAGS.includes(tag);
    let weaknessScore = 0;
    if (isCore) {
      const eloGap = Math.max(0, hybridRating - estimatedRating) * 0.14;
      const scarcityPenalty = Math.max(0, 8 - solved) * 4.5;
      const failPenalty = totalAttempts > 0 ? (100 - acceptanceRate) * 0.45 : 22;
      // Spaced-repetition rustiness bonus (peaks after 30+ days without practicing a learned tag)
      const decayBonus =
        daysSinceLastSolved !== null && daysSinceLastSolved >= 14
          ? Math.min(20, (daysSinceLastSolved - 14) * 0.6)
          : 0;
      weaknessScore = Math.round(eloGap + scarcityPenalty + failPenalty + decayBonus);
    } else {
      weaknessScore = Math.round(totalAttempts > 0 ? (100 - acceptanceRate) * 0.4 : 0);
    }

    let status: TagStat['status'] = 'developing';
    if (solved === 0 && failedAttempts === 0) {
      status = 'untouched';
    } else if (solved >= 8 && acceptanceRate >= 45 && estimatedRating >= hybridRating - 100) {
      status = 'strong';
    } else if ((failedAttempts >= 3 && acceptanceRate < 35) || solved <= 2) {
      status = 'weak';
    }

    tagStats.push({
      tag,
      solved,
      failedAttempts,
      totalAttempts,
      acceptanceRate,
      avgSolvedRating,
      estimatedRating,
      daysSinceLastSolved,
      weaknessScore,
      status,
    });
  }

  const coreTagStats = tagStats.filter((t) => CORE_TAGS.includes(t.tag));
  const weakTags = [...coreTagStats]
    .sort((a, b) => b.weaknessScore - a.weaknessScore)
    .slice(0, 6);

  const strongTags = [...tagStats]
    .filter((t) => t.solved > 0)
    .sort((a, b) => b.estimatedRating - a.estimatedRating || b.solved - a.solved)
    .slice(0, 5);

  // Roadmap Evaluation
  const solvedList = Array.from(solvedMap.values());
  const rawProgressMap = new Map<string, { solved: CFProblem[]; completed: boolean }>();

  for (const node of ROADMAP_NODES) {
    const matching = solvedList.filter((p) => {
      if (!p.rating) return false;
      const inRange = p.rating >= node.ratingMin && p.rating <= node.ratingMax + 100;
      const tagMatch =
        node.tags.length === 0 || p.tags.some((t) => node.tags.includes(t));
      return inRange && tagMatch;
    });
    rawProgressMap.set(node.id, {
      solved: matching,
      completed: matching.length >= node.targetSolves,
    });
  }

  let totalXp = 0;
  let maxXp = 0;
  let activeNodeAssigned = false;

  const roadmapProgress: RoadmapNodeProgress[] = ROADMAP_NODES.map((node) => {
    maxXp += node.xpReward;
    const raw = rawProgressMap.get(node.id)!;
    const solvedCount = raw.solved.length;
    const percent = Math.min(100, Math.round((solvedCount / node.targetSolves) * 100));
    totalXp += Math.round((percent / 100) * node.xpReward);

    const prereqsDone = node.prerequisites.every((pid) => {
      const pre = rawProgressMap.get(pid);
      const preNode = ROADMAP_NODES.find((n) => n.id === pid);
      const unlockThreshold = preNode ? Math.max(5, Math.ceil(preNode.targetSolves * 0.25)) : 10;
      return pre && (pre.completed || pre.solved.length >= unlockThreshold);
    });

    let status: RoadmapNodeProgress['status'] = 'locked';
    if (raw.completed) {
      status = 'completed';
    } else if (prereqsDone || node.prerequisites.length === 0) {
      if (!activeNodeAssigned) {
        status = 'active';
        activeNodeAssigned = true;
      } else {
        status = 'unlocked';
      }
    } else if (solvedCount > 0) {
      status = 'unlocked';
    }

    return {
      node,
      solvedCount,
      targetSolves: node.targetSolves,
      percent,
      status,
      recentSolved: raw.solved.slice(0, 5),
    };
  });

  const activeRoadmapNode =
    roadmapProgress.find((n) => n.status === 'active') ||
    roadmapProgress.find((n) => n.status !== 'completed') ||
    roadmapProgress[roadmapProgress.length - 1];

  // Daily solve streak
  let currentStreak = 0;
  const startOffset = solvedDays.has(todayKey) ? 0 : 1;
  for (let i = startOffset; i < 365; i++) {
    const key = toLocalDayKey(nowSec - i * 86400);
    if (solvedDays.has(key)) {
      currentStreak++;
    } else {
      break;
    }
  }

  return {
    user,
    effectiveRating,
    practiceRating,
    eloUncertainty,
    hybridRating,
    hybridSummary,
    trackedSolveCount,
    avgTrackedMinutes,
    isUnrated,
    totalSolved: solvedMap.size,
    totalSubmissions: submissions.length,
    solvedKeys: new Set(solvedMap.keys()),
    ratingDistribution,
    tagStats: coreTagStats.sort((a, b) => b.solved - a.solved),
    weakTags,
    strongTags,
    upsolveQueue: upsolveQueue.slice(0, 12),
    roadmapProgress,
    activeRoadmapNode,
    totalXp,
    maxXp,
    currentStreak,
    solvedToday: solvedTodayKeys.size,
    lastSyncedAt: Date.now(),
  };
}

function getEffectiveSkillForProblem(
  analysis: UserProfileAnalysis,
  problem: CFProblem,
  anchor: 'contest' | 'hybrid',
  tagStatMap: Map<string, TagStat>
): number {
  if (anchor === 'contest') {
    return analysis.effectiveRating;
  }
  const matchedTagRatings = problem.tags
    .map((t) => tagStatMap.get(t)?.estimatedRating)
    .filter((v): v is number => v !== undefined);

  if (matchedTagRatings.length === 0) {
    return analysis.hybridRating;
  }
  const avgTagElo =
    matchedTagRatings.reduce((a, b) => a + b, 0) / matchedTagRatings.length;
  // Blend 60% global Hybrid Elo + 40% per-tag Elo so new topics start gently
  return analysis.hybridRating * 0.6 + avgTagElo * 0.4;
}

export function pickRecommendedProblem(
  analysis: UserProfileAnalysis,
  problemset: CFProblem[],
  filter: RecommendationFilter,
  skippedKeys: Set<string>
): RecommendationResult | null {
  let minR = filter.minRating;
  let maxR = filter.maxRating;
  let targetTags: string[] = [];

  const targetNode = filter.roadmapNodeId
    ? analysis.roadmapProgress.find((r) => r.node.id === filter.roadmapNodeId)
    : analysis.activeRoadmapNode;

  const isHybridSweetSpot =
    filter.mode === 'sweet_spot' && filter.sweetSpotAnchor === 'hybrid';

  if (filter.mode === 'sweet_spot') {
    if (isHybridSweetSpot) {
      // Allow per-tag ZPD adjustment around hybridRating (soft bounds)
      const base = Math.floor(analysis.hybridRating / 100) * 100;
      minR = Math.max(800, base - 100);
      maxR = Math.min(3500, base + 200);
    } else {
      const base = Math.floor(analysis.effectiveRating / 100) * 100;
      minR = Math.max(800, base);
      maxR = Math.min(3500, base + 200);
    }
    targetTags = analysis.weakTags.slice(0, 4).map((t) => t.tag);
  } else if (filter.mode === 'roadmap' && targetNode) {
    minR = targetNode.node.ratingMin;
    maxR = targetNode.node.ratingMax;
    targetTags = targetNode.node.tags;
  } else if (filter.mode === 'custom' && filter.selectedTag) {
    targetTags = [filter.selectedTag];
  }

  const weakTagMap = new Map(analysis.weakTags.map((t) => [t.tag, t]));
  const tagStatMap = new Map(analysis.tagStats.map((t) => [t.tag, t]));

  const candidates: Array<{
    problem: CFProblem;
    score: number;
    key: string;
    predictedChance: number;
  }> = [];

  for (const p of problemset) {
    if (!p.rating || !p.contestId) continue;
    if (p.rating < minR || p.rating > maxR) continue;
    const key = getProblemKey(p);
    if (analysis.solvedKeys.has(key) || skippedKeys.has(key)) continue;

    if (filter.mode === 'custom' && filter.selectedTag) {
      if (!p.tags.includes(filter.selectedTag)) continue;
    }

    const userSkill = getEffectiveSkillForProblem(
      analysis,
      p,
      filter.sweetSpotAnchor,
      tagStatMap
    );
    const prob = solveProbability(userSkill, p.rating);
    const predictedChance = Math.max(1, Math.min(99, Math.round(prob * 100)));

    let score = 0;
    const solvedCount = p.solvedCount ?? 0;
    score += Math.min(35, Math.log10(Math.max(10, solvedCount)) * 9);
    if (p.contestId >= 1400) score += 14;
    else if (p.contestId >= 1000) score += 7;

    if (filter.mode === 'custom' && filter.selectedTag) {
      score += 30;
    } else if (targetTags.length > 0) {
      const matchingTags = p.tags.filter((t) => targetTags.includes(t));
      if (filter.mode === 'roadmap' && matchingTags.length === 0) continue;
      score += matchingTags.length * 22;
    }

    // ZPD Optimal Challenge Point: peak reward around 55% solve probability in Hybrid Sweet Spot
    if (isHybridSweetSpot) {
      const targetProb = 0.56;
      const dist = Math.abs(prob - targetProb);
      score += Math.max(0, 32 - dist * 90);

      // Spaced-repetition boost for stale learned tags (>= 14 days since last solved)
      const hasStaleTag = p.tags.some((t) => {
        const d = tagStatMap.get(t)?.daysSinceLastSolved;
        return d !== null && d !== undefined && d >= 14;
      });
      if (hasStaleTag) score += 10;
    } else if (filter.mode === 'sweet_spot') {
      const mid = (minR + maxR) / 2;
      score -= Math.abs(p.rating - mid) * 0.02;
    }

    score += Math.random() * 24;
    candidates.push({ problem: p, score, key, predictedChance });
  }

  if (candidates.length === 0) return null;

  let chosen: {
    problem: CFProblem;
    score: number;
    key: string;
    predictedChance: number;
  };

  if (filter.mode === 'custom') {
    const byRating = new Map<number, typeof candidates>();
    for (const c of candidates) {
      const r = c.problem.rating!;
      if (!byRating.has(r)) byRating.set(r, []);
      byRating.get(r)!.push(c);
    }
    const availableRatings = Array.from(byRating.keys());
    const pickedRating =
      availableRatings[Math.floor(Math.random() * availableRatings.length)];
    const bucket = byRating.get(pickedRating)!;
    chosen = bucket[Math.floor(Math.random() * bucket.length)];
  } else {
    candidates.sort((a, b) => b.score - a.score);
    const topPool = candidates.slice(0, Math.min(20, candidates.length));
    chosen = topPool[Math.floor(Math.random() * topPool.length)];
  }

  const reasons: string[] = [];
  if (filter.mode === 'sweet_spot') {
    if (isHybridSweetSpot) {
      reasons.push(
        `Optimal challenge zone (~${chosen.predictedChance}% predicted solve chance for your Elo *${analysis.hybridRating})`
      );
    } else {
      reasons.push(`In your ${minR}–${maxR} sweet spot (Contest rating anchor)`);
    }

    const hitWeak = chosen.problem.tags.find((t) => weakTagMap.has(t));
    if (hitWeak) {
      const stat = weakTagMap.get(hitWeak)!;
      reasons.push(
        stat.solved === 0
          ? `Introduces untouched tag: ${hitWeak} (tag Elo *${stat.estimatedRating})`
          : `Strengthens ${hitWeak} (tag Elo *${stat.estimatedRating} · ${stat.acceptanceRate}% AC)`
      );
    }

    const staleTag = chosen.problem.tags.find((t) => {
      const d = tagStatMap.get(t)?.daysSinceLastSolved;
      return d !== null && d !== undefined && d >= 14;
    });
    if (staleTag && staleTag !== hitWeak) {
      const days = tagStatMap.get(staleTag)!.daysSinceLastSolved!;
      reasons.push(`Spaced-repetition refresh: ${staleTag} (last solved ${days}d ago)`);
    }
  } else if (filter.mode === 'roadmap' && targetNode) {
    reasons.push(
      `Advances "${targetNode.node.title}" (${targetNode.solvedCount}/${targetNode.targetSolves})`
    );
    const hitTag = chosen.problem.tags.find((t) => targetNode.node.tags.includes(t));
    if (hitTag) reasons.push(`Practices stage skill: ${hitTag}`);
  } else {
    reasons.push(`Randomly sampled from ${minR}–${maxR}`);
    if (filter.selectedTag) reasons.push(`Locked to tag: ${filter.selectedTag}`);
  }

  if ((chosen.problem.solvedCount ?? 0) >= 5000) {
    reasons.push(
      `Classic well-tested problem (${(chosen.problem.solvedCount ?? 0).toLocaleString()} solves)`
    );
  }

  return {
    problem: chosen.problem,
    key: chosen.key,
    url: getProblemUrl(chosen.problem),
    reasons,
    matchScore: Math.min(99, Math.max(72, Math.round(chosen.score))),
    predictedSolveChance: chosen.predictedChance,
  };
}
