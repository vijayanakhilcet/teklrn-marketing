export type EngagementAction =
  | "visit"
  | "read"
  | "watch"
  | "like"
  | "repost"
  | "comment"
  | "post"
  | "follow"
  | "bookmark"
  | "share";

export type EngagementState = {
  xp: number;
  streak: number;
  longestStreak: number;
  lastVisit: string | null;
  visitAwardedFor: string | null;
  counts: {
    reads: number;
    watches: number;
    likes: number;
    reposts: number;
    comments: number;
    posts: number;
    follows: number;
    bookmarks: number;
    shares: number;
  };
};

const KEY = "teklrn-social-engagement-v1";
const BOOKMARKS_KEY = "teklrn-social-bookmarks-v1";
const SEEN_AUTHORS_KEY = "teklrn-social-seen-authors-v1";

export const XP_POINTS: Record<EngagementAction, number> = {
  visit: 20,
  read: 2,
  watch: 10,
  like: 10,
  repost: 15,
  comment: 20,
  post: 30,
  follow: 10,
  bookmark: 5,
  share: 5,
};

const COUNT_KEY: Partial<Record<EngagementAction, keyof EngagementState["counts"]>> = {
  read: "reads",
  watch: "watches",
  like: "likes",
  repost: "reposts",
  comment: "comments",
  post: "posts",
  follow: "follows",
  bookmark: "bookmarks",
  share: "shares",
};

export const LEVEL_TITLES = [
  "Newcomer",
  "Explorer",
  "Regular",
  "Insider",
  "Power User",
  "Trendsetter",
  "Social Pro",
  "Legend",
];

export function levelForXp(xp: number): { level: number; title: string; progress: number } {
  const level = Math.floor(xp / 100) + 1;
  const title = LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)];
  return { level, title, progress: xp % 100 };
}

export function defaultEngagement(): EngagementState {
  return {
    xp: 0,
    streak: 0,
    longestStreak: 0,
    lastVisit: null,
    visitAwardedFor: null,
    counts: {
      reads: 0,
      watches: 0,
      likes: 0,
      reposts: 0,
      comments: 0,
      posts: 0,
      follows: 0,
      bookmarks: 0,
      shares: 0,
    },
  };
}

export function loadEngagement(): EngagementState {
  if (typeof window === "undefined") return defaultEngagement();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultEngagement();
    const parsed = JSON.parse(raw) as Partial<EngagementState>;
    const base = defaultEngagement();
    return {
      ...base,
      ...parsed,
      counts: { ...base.counts, ...(parsed.counts ?? {}) },
    };
  } catch {
    return defaultEngagement();
  }
}

export function saveEngagement(state: EngagementState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {}
}

function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export type AwardResult = {
  state: EngagementState;
  gained: number;
  leveledUp: boolean;
  streak: number;
};

export function award(
  prev: EngagementState,
  action: Exclude<EngagementAction, "visit">,
  multiplier: number = 1
): AwardResult {
  const gained = XP_POINTS[action] * multiplier;
  const countKey = COUNT_KEY[action];
  const oldLevel = levelForXp(prev.xp).level;
  const state: EngagementState = {
    ...prev,
    xp: prev.xp + gained,
    counts: {
      ...prev.counts,
      ...(countKey ? { [countKey]: prev.counts[countKey] + 1 } : {}),
    },
  };
  saveEngagement(state);
  return {
    state,
    gained,
    leveledUp: levelForXp(state.xp).level > oldLevel,
    streak: state.streak,
  };
}

export function recordVisit(prev: EngagementState): AwardResult {
  const today = dayKey(new Date());
  const yesterday = dayKey(new Date(Date.now() - 24 * 60 * 60 * 1000));
  let streak = prev.streak;
  if (prev.lastVisit === today) {
    streak = prev.streak || 1;
  } else if (prev.lastVisit === yesterday) {
    streak = prev.streak + 1;
  } else {
    streak = 1;
  }
  const alreadyAwarded = prev.visitAwardedFor === today;
  const gained = alreadyAwarded ? 0 : XP_POINTS.visit;
  const oldLevel = levelForXp(prev.xp).level;
  const state: EngagementState = {
    ...prev,
    xp: prev.xp + gained,
    streak,
    longestStreak: Math.max(prev.longestStreak, streak),
    lastVisit: today,
    visitAwardedFor: today,
  };
  saveEngagement(state);
  return {
    state,
    gained,
    leveledUp: levelForXp(state.xp).level > oldLevel,
    streak,
  };
}

export function loadBookmarks(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function saveBookmarks(ids: string[]) {
  try {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(ids));
  } catch {}
}

export function loadSeenAuthors(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(SEEN_AUTHORS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function saveSeenAuthors(ids: string[]) {
  try {
    localStorage.setItem(SEEN_AUTHORS_KEY, JSON.stringify(ids));
  } catch {}
}
