import { CORE_TAGS, ROADMAP_NODES } from '../data/roadmap';
import {
  CFProblem,
  CFSubmission,
  CFUser,
  HybridTierCheck,
  RecommendationFilter,
  RecommendationResult,
  RoadmapNodeProgress,
  TagStat,
  UpsolveItem,
  UserProfileAnalysis,
} from '../types';
import { getProblemKey, getProblemUrl } from './cfApi';

function toLocalDayKey(unixSeconds: number): string {
  const d = new Date(unixSeconds * 1000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function analyzeProfile(
  user: CFUser,
  submissions: CFSubmission[]
): UserProfileAnalysis {
  const isUnrated = !user.rating || user.rating <= 0;
  const effectiveRating = isUnrated ? 800 : Math.max(800, user.rating!);

  const solvedMap = new Map<string, CFProblem>();
  const failedMap = new Map<
    string,
    { problem: CFProblem; count: number; lastTime: number; lastVerdict: string }
  >();

  const tagSolvedSet = new Map<string, Set<string>>();
  const tagSolvedRatings = new Map<string, number[]>();
  const tagFailCount = new Map<string, number>();

  for (const tag of CORE_TAGS) {
    tagSolvedSet.set(tag, new Set());
    tagSolvedRatings.set(tag, []);
    tagFailCount.set(tag, 0);
  }

  const solvedDays = new Set<string>();
  const todayKey = toLocalDayKey(Math.floor(Date.now() / 1000));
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

  // Rating distribution (800 to 3500) + multi-factor struggle/recency/breadth/virtual tracking for Hybrid Rating
  const ratingDistribution: Record<number, number> = {};
  const problemStats = new Map<
    string,
    {
      rating: number;
      tags: string[];
      solved: boolean;
      isTimedAc: boolean;
      firstAttemptTime: number;
      firstAcTime: number | null;
      wrongBeforeAc: number;
      totalWrong: number;
    }
  >();

  // Process submissions oldest -> newest to accurately measure struggle before first AC
  const chronoSubs = [...submissions].sort(
    (a, b) => a.creationTimeSeconds - b.creationTimeSeconds
  );

  for (const sub of chronoSubs) {
    if (!sub.problem.rating) continue;
    const verdict = sub.verdict || 'UNKNOWN';
    if (verdict === 'TESTING' || verdict === 'COMPILATION_ERROR') continue;

    const key = getProblemKey(sub.problem);
    const bucket = Math.min(3500, Math.max(800, sub.problem.rating));
    let st = problemStats.get(key);
    if (!st) {
      st = {
        rating: bucket,
        tags: sub.problem.tags || [],
        solved: false,
        isTimedAc: false,
        firstAttemptTime: sub.creationTimeSeconds,
        firstAcTime: null,
        wrongBeforeAc: 0,
        totalWrong: 0,
      };
      problemStats.set(key, st);
    }

    if (verdict === 'OK') {
      const pType = sub.author?.participantType;
      if (pType === 'CONTESTANT' || pType === 'VIRTUAL') {
        st.isTimedAc = true;
      }
      if (!st.solved) {
        st.solved = true;
        st.firstAcTime = sub.creationTimeSeconds;
      }
    } else {
      st.totalWrong += 1;
      if (!st.solved) {
        st.wrongBeforeAc += 1;
      }
    }
  }

  for (const prob of solvedMap.values()) {
    if (!prob.rating) continue;
    const bucket = Math.min(3500, Math.max(800, prob.rating));
    ratingDistribution[bucket] = (ratingDistribution[bucket] || 0) + 1;
  }

  const contestBase = Math.floor(effectiveRating / 100) * 100;
  const ninetyDaysAgo = Math.floor(Date.now() / 1000) - 90 * 86400;
  const hasRecentActivity = chronoSubs.some((s) => s.creationTimeSeconds >= ninetyDaysAgo);

  const evalTier = (tier: number, strict: boolean) => {
    let solvedCount = 0;
    let weightedSolves = 0;
    let attemptedCount = 0;
    let totalWrongBeforeAc = 0;
    let recentSolved = 0;
    let quickSolved = 0;
    const distinctTags = new Set<string>();

    for (const st of problemStats.values()) {
      if (st.rating < tier) continue;
      attemptedCount += 1;
      if (st.solved) {
        solvedCount += 1;
        weightedSolves += st.isTimedAc ? 1.5 : 1.0;
        totalWrongBeforeAc += st.wrongBeforeAc;
        if (st.firstAcTime && st.firstAcTime >= ninetyDaysAgo) {
          recentSolved += 1;
        }
        const elapsedSec =
          st.firstAcTime !== null ? Math.max(0, st.firstAcTime - st.firstAttemptTime) : 0;
        if (st.wrongBeforeAc === 0 || elapsedSec <= 3600) {
          quickSolved += 1;
        }
        for (const tag of st.tags) {
          if (CORE_TAGS.includes(tag)) distinctTags.add(tag);
        }
      }
    }

    const requiredSolves = strict ? 15 : 10;
    const requiredTags = strict ? 4 : 3;
    const avgWrong = solvedCount > 0 ? totalWrongBeforeAc / solvedCount : 0;
    const completionRate = attemptedCount > 0 ? solvedCount / attemptedCount : 0;
    const smoothRate = solvedCount > 0 ? quickSolved / solvedCount : 0;

    const solvesOk = weightedSolves >= requiredSolves;
    const tagsOk = distinctTags.size >= requiredTags;
    const retriesOk = solvedCount > 0 && avgWrong <= 2.5;
    const finishOk = completionRate >= 0.45;
    const smoothOk = smoothRate >= 0.5;
    const recencyOk = !hasRecentActivity || recentSolved >= 3;

    return {
      passed: solvesOk && tagsOk && retriesOk && finishOk && smoothOk && recencyOk,
      solvedCount,
      weightedSolves: Math.round(weightedSolves * 10) / 10,
      requiredSolves,
      tagsCount: distinctTags.size,
      requiredTags,
      avgWrong: Math.round(avgWrong * 10) / 10,
      completionRate: Math.round(completionRate * 100),
      smoothRate: Math.round(smoothRate * 100),
      recentSolves: recentSolved,
      attemptedCount,
      solvesOk,
      tagsOk,
      retriesOk,
      finishOk,
      smoothOk,
      recencyOk,
    };
  };

  let practiceRating = 800;
  let hybridSummary = 'Baseline 800 (building volume & consistency)';
  let hybridNextCheck: HybridTierCheck | null = null;
  const maxAllowedTier = isUnrated ? 3300 : Math.min(3300, contestBase + 400);

  for (let tier = 900; tier <= maxAllowedTier; tier += 100) {
    const strict = !isUnrated && tier > contestBase + 200;
    const ev = evalTier(tier, strict);

    if (ev.passed) {
      practiceRating = tier;
      hybridSummary = `${ev.weightedSolves}w solves · ${(ev.avgWrong + 1).toFixed(1)} tries/AC · ${ev.completionRate}% finish · ${ev.tagsCount} tags`;
    } else {
      hybridNextCheck = {
        targetTier: tier,
        weightedSolves: ev.weightedSolves,
        requiredSolves: ev.requiredSolves,
        tagsCount: ev.tagsCount,
        requiredTags: ev.requiredTags,
        avgWrong: ev.avgWrong,
        completionRate: ev.completionRate,
        smoothRate: ev.smoothRate,
        recentSolves: ev.recentSolves,
        recencyOk: ev.recencyOk,
        solvesOk: ev.solvesOk,
        tagsOk: ev.tagsOk,
        retriesOk: ev.retriesOk,
        finishOk: ev.finishOk,
        smoothOk: ev.smoothOk,
        isRecoveryDrop: false,
      };
      break;
    }
  }

  let hybridRating = practiceRating;
  let isRecoveryDrop = false;

  if (!isUnrated) {
    if (practiceRating >= contestBase) {
      hybridRating = Math.min(practiceRating, contestBase + 400);
    } else {
      // Check if user is actively struggling or rusty at contestBase -> gentle -100 recovery drop
      const atContest = evalTier(contestBase, false);
      const struggling =
        atContest.attemptedCount >= 5 &&
        (atContest.completionRate < 35 || atContest.avgWrong > 3.0);
      const rusty = hasRecentActivity && atContest.recentSolves === 0;

      if (contestBase > 800 && (struggling || rusty)) {
        hybridRating = Math.max(800, contestBase - 100);
        isRecoveryDrop = true;
        hybridSummary = struggling
          ? `Recovery -100 (${atContest.completionRate}% finish at *${contestBase})`
          : `Recovery -100 (no recent *${contestBase}+ solves in 90d)`;
      } else {
        hybridRating = contestBase;
      }
    }
  }

  if (hybridNextCheck) {
    hybridNextCheck.isRecoveryDrop = isRecoveryDrop;
  }

  // Upsolve Queue (attempted, never solved, prefer rated & recent)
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

  // Tag Mastery & Weakness Scoring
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

    // Weakness score: high if core tag has few solves, low accuracy, or low avg rating
    const isCore = CORE_TAGS.includes(tag);
    let weaknessScore = 0;
    if (isCore) {
      const scarcityPenalty = Math.max(0, 10 - solved) * 5;
      const failPenalty = totalAttempts > 0 ? (100 - acceptanceRate) * 0.55 : 25;
      const ratingGap =
        avgSolvedRating > 0 ? Math.max(0, effectiveRating - avgSolvedRating) * 0.08 : 20;
      weaknessScore = Math.round(scarcityPenalty + failPenalty + ratingGap);
    } else {
      weaknessScore = Math.round((totalAttempts > 0 ? (100 - acceptanceRate) * 0.4 : 0));
    }

    let status: TagStat['status'] = 'developing';
    if (solved === 0 && failedAttempts === 0) {
      status = 'untouched';
    } else if (solved >= 8 && acceptanceRate >= 45) {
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
    .sort((a, b) => b.solved - a.solved || b.acceptanceRate - a.acceptanceRate)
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

  // Calculate daily solve streak
  let currentStreak = 0;
  const nowSec = Math.floor(Date.now() / 1000);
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
    hybridRating,
    hybridSummary,
    hybridNextCheck,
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

  if (filter.mode === 'sweet_spot') {
    const anchor =
      filter.sweetSpotAnchor === 'hybrid'
        ? analysis.hybridRating
        : analysis.effectiveRating;
    const base = Math.floor(anchor / 100) * 100;
    minR = Math.max(800, base);
    maxR = Math.min(3500, base + 200);
    targetTags = analysis.weakTags.slice(0, 4).map((t) => t.tag);
  } else if (filter.mode === 'roadmap' && targetNode) {
    minR = targetNode.node.ratingMin;
    maxR = targetNode.node.ratingMax;
    targetTags = targetNode.node.tags;
  } else if (filter.mode === 'custom' && filter.selectedTag) {
    targetTags = [filter.selectedTag];
  }

  const weakTagMap = new Map(analysis.weakTags.map((t) => [t.tag, t]));

  const candidates: Array<{ problem: CFProblem; score: number; key: string }> = [];

  for (const p of problemset) {
    if (!p.rating || !p.contestId) continue;
    if (p.rating < minR || p.rating > maxR) continue;
    const key = getProblemKey(p);
    if (analysis.solvedKeys.has(key) || skippedKeys.has(key)) continue;

    // Prefer modern contests (contestId >= 1000) & popular well-tested problems
    let score = 0;
    const solvedCount = p.solvedCount ?? 0;
    score += Math.min(35, Math.log10(Math.max(10, solvedCount)) * 9);
    if (p.contestId >= 1400) score += 14;
    else if (p.contestId >= 1000) score += 7;

    if (filter.mode === 'custom' && filter.selectedTag) {
      if (!p.tags.includes(filter.selectedTag)) continue;
      score += 30;
    } else if (targetTags.length > 0) {
      const matchingTags = p.tags.filter((t) => targetTags.includes(t));
      if (filter.mode === 'roadmap' && matchingTags.length === 0) continue;
      score += matchingTags.length * 22;
    }

    // Only gently favor center in sweet_spot mode; never bias custom/roadmap toward the midpoint
    if (filter.mode === 'sweet_spot') {
      const mid = (minR + maxR) / 2;
      score -= Math.abs(p.rating - mid) * 0.02;
    }

    // Add controlled randomness so rerolling feels fresh while staying high quality
    score += Math.random() * 24;

    candidates.push({ problem: p, score, key });
  }

  if (candidates.length === 0) return null;

  let chosen: { problem: CFProblem; score: number; key: string };

  if (filter.mode === 'custom') {
    // Group by rating bucket so every rating in [minR, maxR] has an equal chance
    const byRating = new Map<number, Array<{ problem: CFProblem; score: number; key: string }>>();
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
    const anchorLabel =
      filter.sweetSpotAnchor === 'hybrid'
        ? `Hybrid anchor · Practice *${analysis.practiceRating}`
        : 'Contest rating anchor';
    reasons.push(`In your ${minR}–${maxR} sweet spot (${anchorLabel})`);
    const hitWeak = chosen.problem.tags.find((t) => weakTagMap.has(t));
    if (hitWeak) {
      const stat = weakTagMap.get(hitWeak)!;
      reasons.push(
        stat.solved === 0
          ? `Introduces untouched core tag: ${hitWeak}`
          : `Strengthens weak tag: ${hitWeak} (${stat.solved} solved, ${stat.acceptanceRate}% AC)`
      );
    }
  } else if (filter.mode === 'roadmap' && targetNode) {
    reasons.push(`Advances "${targetNode.node.title}" (${targetNode.solvedCount}/${targetNode.targetSolves})`);
    const hitTag = chosen.problem.tags.find((t) => targetNode.node.tags.includes(t));
    if (hitTag) reasons.push(`Practices stage skill: ${hitTag}`);
  } else {
    reasons.push(`Matches custom range ${minR}–${maxR}`);
    if (filter.selectedTag) reasons.push(`Locked to tag: ${filter.selectedTag}`);
  }

  if ((chosen.problem.solvedCount ?? 0) >= 5000) {
    reasons.push(`Classic beginner-verified problem (${(chosen.problem.solvedCount ?? 0).toLocaleString()} solves)`);
  }

  return {
    problem: chosen.problem,
    key: chosen.key,
    url: getProblemUrl(chosen.problem),
    reasons,
    matchScore: Math.min(99, Math.max(72, Math.round(chosen.score))),
  };
}
