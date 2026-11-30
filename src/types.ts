export interface CFUser {
  handle: string;
  rating?: number;
  maxRating?: number;
  rank?: string;
  maxRank?: string;
  avatar?: string;
  titlePhoto?: string;
  contribution?: number;
  friendOfCount?: number;
  registrationTimeSeconds?: number;
}

export interface CFProblem {
  contestId?: number;
  index: string;
  name: string;
  type?: string;
  rating?: number;
  tags: string[];
  solvedCount?: number;
}

export interface CFSubmission {
  id: number;
  contestId?: number;
  creationTimeSeconds: number;
  problem: CFProblem;
  verdict?: string;
  programmingLanguage?: string;
  author?: {
    participantType?: string;
  };
}

export interface TagStat {
  tag: string;
  solved: number;
  failedAttempts: number;
  totalAttempts: number;
  acceptanceRate: number;
  avgSolvedRating: number;
  weaknessScore: number; // Higher = weaker / needs more focus
  status: 'strong' | 'developing' | 'weak' | 'untouched';
}

export interface UpsolveItem {
  key: string;
  problem: CFProblem;
  failedCount: number;
  lastAttemptSeconds: number;
  lastVerdict: string;
}

export interface RoadmapResource {
  title: string;
  url: string;
  source: string;
}

export interface RoadmapNode {
  id: string;
  stage: number;
  stageName: string;
  title: string;
  subtitle: string;
  ratingMin: number;
  ratingMax: number;
  targetSolves: number;
  tags: string[];
  prerequisites: string[];
  concepts: string[];
  resources: RoadmapResource[];
  xpReward: number;
}

export interface RoadmapNodeProgress {
  node: RoadmapNode;
  solvedCount: number;
  targetSolves: number;
  percent: number;
  status: 'completed' | 'active' | 'unlocked' | 'locked';
  recentSolved: CFProblem[];
}

export interface HybridTierCheck {
  targetTier: number;
  weightedSolves: number;
  requiredSolves: number;
  tagsCount: number;
  requiredTags: number;
  avgWrong: number;
  completionRate: number; // 0..100
  smoothRate: number; // 0..100
  recentSolves: number;
  recencyOk: boolean;
  solvesOk: boolean;
  tagsOk: boolean;
  retriesOk: boolean;
  finishOk: boolean;
  smoothOk: boolean;
  isRecoveryDrop: boolean;
}

export interface UserProfileAnalysis {
  user: CFUser;
  effectiveRating: number;
  practiceRating: number;
  hybridRating: number;
  hybridSummary: string;
  hybridNextCheck: HybridTierCheck | null;
  isUnrated: boolean;
  totalSolved: number;
  totalSubmissions: number;
  solvedKeys: Set<string>;
  ratingDistribution: Record<number, number>;
  tagStats: TagStat[];
  weakTags: TagStat[];
  strongTags: TagStat[];
  upsolveQueue: UpsolveItem[];
  roadmapProgress: RoadmapNodeProgress[];
  activeRoadmapNode: RoadmapNodeProgress;
  totalXp: number;
  maxXp: number;
  currentStreak: number;
  solvedToday: number;
  lastSyncedAt: number;
}

export type PickerMode = 'sweet_spot' | 'roadmap' | 'custom';
export type SweetSpotAnchor = 'contest' | 'hybrid';

export interface RecommendationFilter {
  mode: PickerMode;
  sweetSpotAnchor: SweetSpotAnchor;
  minRating: number;
  maxRating: number;
  selectedTag: string; // '' means auto/any
  roadmapNodeId?: string;
}

export interface RecommendationResult {
  problem: CFProblem;
  key: string;
  url: string;
  reasons: string[];
  matchScore: number;
}
