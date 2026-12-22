/**
 * The feature generator: turns the things people do somewhere into quests with XP, streaks, badges and level pacing.
 *
 * Same rules as the generator in the Gami NOVA app and the Gami plugin for Claude, trimmed to what this site needs.
 * Change the scoring, XP or level numbers there first, then here, so the same input never gives two answers.
 *
 * Pure: no network, no storage, no model. XP is earned for doing something, never for a wager.
 */
export type Frequency = 'once' | 'daily' | 'weekly' | 'monthly';
export type Proof = 'scan' | 'check_in' | 'action' | 'quiz';
export type Rating = 0 | 1 | 2 | 3;
export type Effort = 1 | 2 | 3 | 4 | 5;

export interface FeatureAction {
  title: string;
  /** What the player does, as a verb phrase: "finish a lesson". */
  action: string;
  proof: Proof;
  minutes: number;
  effort: Effort;
  frequency: Frequency;
  /** How much it matters to the owner, and how often people skip it. */
  matters: Rating;
  struggle: Rating;
  /** What led to this suggestion, shown to the visitor. */
  why: string;
}

export interface Quest {
  id: string;
  title: string;
  action: string;
  proof: Proof;
  frequency: Frequency;
  xp: number;
  score: number;
  why: string;
}

export type BadgeRule =
  | { type: 'completions'; at: number }
  | { type: 'streak'; questId: string; at: number }
  | { type: 'level'; at: number }
  | { type: 'set'; questIds: string[] };

export interface FeaturePack {
  version: 1;
  product: string;
  quests: Quest[];
  streaks: { questId: string; milestones: { at: number; bonusXp: number }[] }[];
  badges: { id: string; title: string; rule: string; when: BadgeRule }[];
  leaderboard: { metric: 'xp'; period: 'week' | 'month'; size: number };
  /** XP one regular player earns in a week, before streak bonuses and one-time quests. */
  weeklyXp: number;
  oneTimeXp: number;
  /** Weeks of regular play to reach level 5, or null when these quests never add up to it. */
  weeksToLevel5: number | null;
}

export const MAX_QUESTS = 8;
const MAX_XP = 100_000;

const PER_WEEK: Record<Frequency, number> = { once: 0, daily: 5, weekly: 1, monthly: 0.25 };
const MILESTONES: Record<Frequency, number[]> = { once: [], daily: [3, 7, 30], weekly: [4, 12], monthly: [3] };
const UNIT: Record<Frequency, string> = { once: 'times', daily: 'days', weekly: 'weeks', monthly: 'months' };
const BOOST: Record<Frequency, number> = { once: 0.7, daily: 1, weekly: 0.85, monthly: 0.7 };
const EFFORT: Record<Effort, number> = { 1: 1, 2: 1.5, 3: 2, 4: 3, 5: 4.5 };
const PROOF: Record<Proof, number> = { scan: 1.2, check_in: 1.3, action: 1, quiz: 1.1 };

const CHANCE_WORDS =
  /\b(bets?|betting|wager(?:s|ed|ing)?|gambl(?:e|es|ed|er|ers|ing)|casinos?|slot machines?|play (?:the )?slots|(?:free|bonus) spins?|spin (?:the|a) wheel|roulette|blackjack|baccarat|poker|jackpots?|lotter(?:y|ies)|raffles?|sweepstakes?|scratch ?cards?|loot ?box(?:es)?|parlays?|sportsbooks?)\b/i;

export const isGameOfChance = (text: string) => CHANCE_WORDS.test(text);

/** 5 XP a minute × effort × proof, to the nearest 25. */
export const suggestXp = (a: Pick<FeatureAction, 'minutes' | 'effort' | 'proof'>) =>
  Math.min(MAX_XP, Math.max(25, Math.round((a.minutes * 5 * EFFORT[a.effort] * PROOF[a.proof]) / 25) * 25));

/** 0 to 100. High only when it matters and it slips; a game does not help with the rest. */
export const scoreFit = (a: Pick<FeatureAction, 'matters' | 'struggle' | 'frequency'>) =>
  Math.round((a.matters / 3) * (a.struggle / 3) * BOOST[a.frequency] * 100);

/** Total XP needed to reach a level. */
export const xpToReach = (level: number) => (level <= 1 ? 0 : 500 * (level - 1) + 250 * (level - 1) * (level - 2));

export const slugOf = (title: string) =>
  title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'quest';

export function generateFeatures(product: string, actions: FeatureAction[]): FeaturePack {
  const taken = new Set<string>();
  const quests: Quest[] = actions
    .filter((a) => !isGameOfChance(`${a.title} ${a.action}`))
    .map((a) => ({ a, score: scoreFit(a) }))
    .filter(({ score }) => score >= 20)
    .sort((x, y) => y.score - x.score)
    .slice(0, MAX_QUESTS)
    .map(({ a, score }) => {
      const base = slugOf(a.title);
      let id = base;
      for (let n = 2; taken.has(id); n += 1) id = `${base}-${n}`;
      taken.add(id);
      return { id, title: a.title, action: a.action, proof: a.proof, frequency: a.frequency, xp: suggestXp(a), score, why: a.why };
    });

  const repeats = quests.filter((q) => q.frequency !== 'once');
  const once = quests.filter((q) => q.frequency === 'once');
  const weeklyXp = Math.round(quests.reduce((sum, q) => sum + q.xp * PER_WEEK[q.frequency], 0));
  const oneTimeXp = once.reduce((sum, q) => sum + q.xp, 0);
  const left = xpToReach(5) - oneTimeXp;

  const badges: FeaturePack['badges'] = quests.length
    ? [
        { id: 'first-quest', title: 'First quest', rule: 'Complete any quest.', when: { type: 'completions', at: 1 } },
        ...repeats.slice(0, 3).map((q) => {
          const at = MILESTONES[q.frequency][q.frequency === 'daily' ? 1 : 0];
          return {
            id: `streak-${q.id}`,
            title: `${q.title} ×${at}`,
            rule: `Complete "${q.title}" ${at} ${UNIT[q.frequency]} in a row.`,
            when: { type: 'streak' as const, questId: q.id, at },
          };
        }),
        ...(once.length > 1
          ? [{ id: 'full-set', title: 'Full set', rule: 'Complete every one-time quest.', when: { type: 'set' as const, questIds: once.map((q) => q.id) } }]
          : []),
        { id: 'level-5', title: 'Level 5', rule: 'Reach level 5.', when: { type: 'level', at: 5 } },
      ]
    : [];

  return {
    version: 1,
    product,
    quests,
    streaks: repeats.map((q) => ({
      questId: q.id,
      milestones: MILESTONES[q.frequency].map((at) => ({
        at,
        bonusXp: Math.min(MAX_XP, Math.max(25, Math.round((q.xp * at * 0.2) / 25) * 25)),
      })),
    })),
    badges,
    leaderboard: { metric: 'xp', period: repeats.some((q) => q.frequency !== 'monthly') ? 'week' : 'month', size: 10 },
    weeklyXp,
    oneTimeXp,
    weeksToLevel5: left <= 0 ? 1 : weeklyXp > 0 ? Math.ceil(left / weeklyXp) : null,
  };
}

/** The pack as one dependency-free ES module: the data plus the rules that run it. */
export function featureModule(pack: FeaturePack): string {
  return `// Generated by Gami for ${pack.product.replace(/[\r\n\u2028\u2029]/g, ' ')}.
// Call complete() on your server, after you have checked the person really did it.
// A browser that keeps its own XP can be edited by the person using it.

export const features = ${JSON.stringify(pack, null, 2)};

export const newPlayer = () => ({ xp: 0, completions: 0, quests: {}, badges: [] });

/** Total XP needed to reach a level. Same curve as Gami. */
export const xpToReach = (level) => (level <= 1 ? 0 : 500 * (level - 1) + 250 * (level - 1) * (level - 2));

export const levelFor = (xp) => {
  let level = 1;
  while (xpToReach(level + 1) <= xp) level += 1;
  return level;
};

/** The day, week (from Monday) or month a time falls in, in UTC. One-time quests have a single window. */
const windowOf = (frequency, ms) => {
  if (frequency === 'once') return 0;
  const day = Math.floor(ms / 86400000);
  if (frequency === 'daily') return day;
  if (frequency === 'weekly') return Math.floor((day + 3) / 7);
  const date = new Date(ms);
  return date.getUTCFullYear() * 12 + date.getUTCMonth();
};

/** Record one completion. A repeat in the same day, week or month, or of a one-time quest, earns nothing. */
export function complete(player, questId, now = Date.now()) {
  const quest = features.quests.find((q) => q.id === questId);
  if (!quest) throw new Error('Unknown quest: ' + questId);
  const current = windowOf(quest.frequency, now);
  const before = Object.hasOwn(player.quests, questId) ? player.quests[questId] : null;
  if (before && current <= before.last) {
    return { player, earned: 0, streak: before.streak, badges: [], level: levelFor(player.xp), leveledUp: false };
  }
  const streak = before && current === before.last + 1 ? before.streak + 1 : 1;
  const plan = features.streaks.find((s) => s.questId === questId);
  const bonus = plan?.milestones.find((m) => m.at === streak)?.bonusXp ?? 0;
  const earned = quest.xp + bonus;
  const next = {
    ...player,
    xp: player.xp + earned,
    completions: player.completions + 1,
    quests: { ...player.quests, [questId]: { last: current, streak } },
  };
  const level = levelFor(next.xp);
  const badges = features.badges.filter(({ id, when }) => {
    if (player.badges.includes(id)) return false;
    if (when.type === 'completions') return next.completions >= when.at;
    if (when.type === 'level') return level >= when.at;
    if (when.type === 'set') return when.questIds.every((q) => Object.hasOwn(next.quests, q));
    return when.questId === questId && streak >= when.at;
  });
  next.badges = [...player.badges, ...badges.map((b) => b.id)];
  return { player: next, earned, streak, badges, level, leveledUp: level > levelFor(player.xp) };
}
`;
}
