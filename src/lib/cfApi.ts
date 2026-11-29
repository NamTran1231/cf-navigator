import { CFProblem, CFSubmission, CFUser } from '../types';

const CF_API_BASE = 'https://codeforces.com/api';
const PROBLEMSET_CACHE_KEY = 'cf_nav_problemset_v1';
const PROBLEMSET_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

type CompactProblem = [
  number, // contestId
  string, // index
  string, // name
  number, // rating
  string[], // tags
  number, // solvedCount
];

interface ProblemsetCache {
  savedAt: number;
  problems: CompactProblem[];
}

let lastRequestAt = 0;

async function rateLimitedFetch(url: string, retries = 1): Promise<Response> {
  const now = Date.now();
  const minGap = 650;
  const waitMs = Math.max(0, minGap - (now - lastRequestAt));
  if (waitMs > 0) {
    await new Promise((res) => setTimeout(res, waitMs));
  }
  lastRequestAt = Date.now();

  const res = await fetch(url);
  if ((res.status === 429 || res.status === 503) && retries > 0) {
    await new Promise((r) => setTimeout(r, 2100));
    lastRequestAt = Date.now();
    return rateLimitedFetch(url, retries - 1);
  }
  return res;
}

async function cfGet<T>(endpoint: string): Promise<T> {
  const res = await rateLimitedFetch(`${CF_API_BASE}/${endpoint}`);
  let data: { status: string; result?: T; comment?: string };
  try {
    data = await res.json();
  } catch {
    throw new Error(`Codeforces API returned an unexpected response (HTTP ${res.status}).`);
  }

  if (data.status !== 'OK' || !data.result) {
    throw new Error(data.comment || 'Codeforces API request failed.');
  }
  return data.result;
}

const HANDLE_REGEX = /^[a-zA-Z0-9_.-]{1,32}$/;

export function isValidHandle(handle: string): boolean {
  return HANDLE_REGEX.test(handle.trim());
}

export function sanitizeHttpsUrl(url?: string): string | null {
  if (!url) return null;
  const normalized = url.startsWith('//') ? `https:${url}` : url;
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export async function fetchUserInfo(handle: string): Promise<CFUser> {
  const trimmed = handle.trim();
  if (!isValidHandle(trimmed)) {
    throw new Error('Invalid handle format. Use letters, numbers, "_", "-", or "." only.');
  }
  const clean = encodeURIComponent(trimmed);
  const users = await cfGet<CFUser[]>(`user.info?handles=${clean}`);
  if (!users || users.length === 0) {
    throw new Error(`Handle "${trimmed}" not found on Codeforces.`);
  }
  return users[0];
}

export async function fetchUserSubmissions(handle: string): Promise<CFSubmission[]> {
  const trimmed = handle.trim();
  if (!isValidHandle(trimmed)) {
    throw new Error('Invalid handle format.');
  }
  const clean = encodeURIComponent(trimmed);
  return cfGet<CFSubmission[]>(`user.status?handle=${clean}&from=1&count=3000`);
}

export function getCachedProblemset(): CFProblem[] | null {
  try {
    const raw = localStorage.getItem(PROBLEMSET_CACHE_KEY);
    if (!raw) return null;
    const parsed: ProblemsetCache = JSON.parse(raw);
    if (!parsed.savedAt || Date.now() - parsed.savedAt > PROBLEMSET_TTL_MS) {
      return null;
    }
    return parsed.problems.map(([contestId, index, name, rating, tags, solvedCount]) => ({
      contestId,
      index,
      name,
      rating,
      tags,
      solvedCount,
    }));
  } catch {
    return null;
  }
}

export async function fetchProblemset(forceRefresh = false): Promise<CFProblem[]> {
  if (!forceRefresh) {
    const cached = getCachedProblemset();
    if (cached && cached.length > 0) {
      return cached;
    }
  }

  const data = await cfGet<{
    problems: CFProblem[];
    problemStatistics: Array<{ contestId?: number; index: string; solvedCount: number }>;
  }>('problemset.problems');

  const solvedMap = new Map<string, number>();
  for (const stat of data.problemStatistics || []) {
    if (stat.contestId) {
      solvedMap.set(`${stat.contestId}-${stat.index}`, stat.solvedCount);
    }
  }

  const ratedProblems: CFProblem[] = [];
  const compact: CompactProblem[] = [];

  for (const p of data.problems || []) {
    if (!p.contestId || !p.rating) continue;
    const key = `${p.contestId}-${p.index}`;
    const solvedCount = solvedMap.get(key) ?? 0;
    const enriched: CFProblem = {
      contestId: p.contestId,
      index: p.index,
      name: p.name,
      rating: p.rating,
      tags: p.tags || [],
      solvedCount,
    };
    ratedProblems.push(enriched);
    compact.push([p.contestId, p.index, p.name, p.rating, p.tags || [], solvedCount]);
  }

  try {
    const payload: ProblemsetCache = {
      savedAt: Date.now(),
      problems: compact,
    };
    localStorage.setItem(PROBLEMSET_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors gracefully
  }

  return ratedProblems;
}

export function getProblemKey(problem: { contestId?: number; index: string; name?: string }): string {
  if (problem.contestId) {
    return `${problem.contestId}-${problem.index}`;
  }
  return `${problem.name || 'unknown'}-${problem.index}`;
}

export function getProblemUrl(problem: { contestId?: number; index: string }): string {
  if (!problem.contestId) return 'https://codeforces.com/problemset';
  return `https://codeforces.com/problemset/problem/${problem.contestId}/${problem.index}`;
}

export function getRankStyle(rating?: number): {
  label: string;
  textClass: string;
  badgeClass: string;
} {
  if (!rating || rating < 1200) {
    return {
      label: rating ? 'Newbie' : 'Unrated',
      textClass: 'text-zinc-300',
      badgeClass: 'bg-zinc-800/90 text-zinc-300 border-zinc-700',
    };
  }
  if (rating < 1400) {
    return {
      label: 'Pupil',
      textClass: 'text-emerald-400',
      badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    };
  }
  if (rating < 1600) {
    return {
      label: 'Specialist',
      textClass: 'text-cyan-400',
      badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
    };
  }
  if (rating < 1900) {
    return {
      label: 'Expert',
      textClass: 'text-blue-400',
      badgeClass: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    };
  }
  if (rating < 2100) {
    return {
      label: 'Candidate Master',
      textClass: 'text-violet-400',
      badgeClass: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
    };
  }
  if (rating < 2400) {
    return {
      label: 'Master',
      textClass: 'text-amber-400',
      badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    };
  }
  return {
    label: 'Grandmaster',
    textClass: 'text-rose-400',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  };
}
