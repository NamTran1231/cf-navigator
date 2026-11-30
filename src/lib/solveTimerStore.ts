const START_TIMES_KEY = 'cf_nav_problem_starts_v1';

export type ProblemStartMap = Record<string, number>; // problemKey -> unix seconds

export function loadProblemStartTimes(): ProblemStartMap {
  try {
    const raw = localStorage.getItem(START_TIMES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function recordProblemStart(problemKey: string, overwrite = false): ProblemStartMap {
  const map = loadProblemStartTimes();
  if (overwrite || !map[problemKey]) {
    map[problemKey] = Math.floor(Date.now() / 1000);
    try {
      localStorage.setItem(START_TIMES_KEY, JSON.stringify(map));
    } catch {
      // Ignore storage quota errors
    }
  }
  return map;
}

export function clearProblemStart(problemKey: string): ProblemStartMap {
  const map = loadProblemStartTimes();
  delete map[problemKey];
  try {
    localStorage.setItem(START_TIMES_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
  return map;
}
