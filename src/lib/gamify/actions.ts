/** What to reward: from the signals read on a site, or from a starter kit when someone names a thing instead of a link. */
import type { FeatureAction } from './engine.js';
import type { SiteSignals } from './signals.js';

type Row = [title: string, action: string, proof: FeatureAction['proof'], minutes: number, effort: FeatureAction['effort'], frequency: FeatureAction['frequency'], matters: FeatureAction['matters'], struggle: FeatureAction['struggle']];

const toAction = ([title, action, proof, minutes, effort, frequency, matters, struggle]: Row, why: string): FeatureAction => ({
  title, action, proof, minutes, effort, frequency, matters, struggle, why,
});

export interface Found {
  actions: FeatureAction[];
  /** Things on the page that should not earn XP, and why. */
  leftOut: { what: string; why: string }[];
}

export function actionsFromSignals(s: SiteSignals): Found {
  const actions: FeatureAction[] = [];
  const leftOut: Found['leftOut'] = [];
  const add = (when: boolean, why: string, ...row: Row) => {
    if (when) actions.push(toAction(row, why));
  };

  add(s.signup, 'Found a way to sign up.', 'Create your account', 'create an account and confirm your email', 'action', 5, 2, 'once', 3, 3);
  add(s.booking, 'Found bookings.', 'Show up', 'attend an appointment you booked', 'check_in', 20, 2, 'monthly', 3, 3);
  add(s.events, 'Found events.', 'Be there', 'check in at an event with the event QR', 'check_in', 25, 2, 'monthly', 3, 2);
  add(s.courses, 'Found courses or tutorials.', 'Lesson of the day', 'finish a lesson and pass a 3-question quiz', 'quiz', 15, 2, 'daily', 3, 3);
  add(s.referral || s.signup || s.shop, s.referral ? 'Found a referral page.' : 'People can join or buy, so a referral can be counted.', 'Bring a friend', 'invite a friend who joins', 'action', 10, 3, 'weekly', 3, 3);
  add(s.shop || s.reviews, s.reviews ? 'Found customer reviews.' : 'Found a shop.', 'Share your verdict', 'review something you bought, good or bad', 'action', 10, 2, 'monthly', 2, 3);
  add(s.blog, 'Found articles.', 'Read and answer', 'read this week’s article and pass a short quiz', 'quiz', 8, 2, 'weekly', 2, 2);
  add(s.newsletter, 'Found an email sign-up.', 'Join the newsletter', 'subscribe and confirm your email', 'action', 3, 1, 'once', 2, 3);
  add(s.app, 'Found a mobile app.', 'Open the app', 'sign in to the mobile app for the first time', 'action', 5, 2, 'once', 3, 2);
  add(s.discord, 'Found a Discord link.', 'Join the Discord', 'join the Discord server', 'action', 3, 1, 'once', 2, 3);
  add(s.telegram, 'Found a Telegram link.', 'Join the Telegram', 'join the Telegram group', 'action', 3, 1, 'once', 2, 3);
  add(s.onchain, 'Found wallet support.', 'Connect a wallet', 'connect a wallet and sign in with it', 'action', 5, 2, 'once', 2, 2);
  for (const slug of s.tagged) {
    const words = slug.replace(/[_-]+/g, ' ').trim();
    add(true, `Tagged data-gami-action="${slug}".`, words.charAt(0).toUpperCase() + words.slice(1), words, 'action', 5, 2, 'once', 3, 3);
  }

  if (s.shop) leftOut.push({ what: 'Buying', why: 'That earns through card rewards, 1 XP per £1 settled, not through a quest.' });
  if (s.followOnly) leftOut.push({ what: 'Following social accounts', why: 'Most networks do not let anyone confirm a follow, so it would be paid on trust.' });
  if (s.video) leftOut.push({ what: 'Watching a video', why: 'Play events come from the browser and are easy to fake.' });
  if (s.contact) leftOut.push({ what: 'Sending the contact form', why: 'Rewarding it invites spam.' });
  leftOut.push({ what: 'Page views and time on site', why: 'Scripts would collect the XP, not people.' });
  return { actions, leftOut };
}

export interface Kit {
  id: string;
  label: string;
  match: RegExp;
  rows: Row[];
}

const FRIEND: Row = ['Bring a friend', 'invite a friend who joins', 'action', 10, 3, 'weekly', 3, 3];

export const KITS: Kit[] = [
  { id: 'shop', label: 'Shop', match: /\b(shops?|stores?|retail|ecommerce|e-commerce|boutique|merch)\b/i, rows: [
    ['Come back soon', 'scan the QR at the counter on a visit', 'scan', 10, 1, 'weekly', 3, 3],
    ['Share your verdict', 'review something you bought, good or bad', 'action', 10, 2, 'monthly', 2, 3],
    ['Create your account', 'create an account and confirm your email', 'action', 5, 2, 'once', 3, 3],
    FRIEND,
  ] },
  { id: 'cafe', label: 'Café or restaurant', match: /\b(caf[eé]s?|coffee|restaurants?|bars?|pubs?|baker(y|ies)|food|diner|pizza|takeaway)\b/i, rows: [
    ['Regular', 'scan the QR at the counter on a visit', 'scan', 10, 1, 'weekly', 3, 3],
    ['Try something new', 'order an item you have not had before and scan its QR', 'scan', 15, 1, 'monthly', 2, 3],
    ['Bring the table', 'visit with a friend and check in together', 'check_in', 20, 2, 'monthly', 3, 3],
  ] },
  { id: 'gym', label: 'Gym or fitness', match: /\b(gyms?|fitness|workouts?|yoga|pilates|running|run club|crossfit|sports?|training|exercise|climbing|cycling|swimming)\b/i, rows: [
    ['Show up streak', 'check in for a session', 'check_in', 30, 3, 'weekly', 3, 3],
    ['Try a new class', 'check in at a class you have not tried', 'check_in', 30, 3, 'monthly', 2, 3],
    ['Log your week', 'log what you trained this week', 'action', 5, 2, 'weekly', 2, 3],
    ['Train together', 'bring a friend to a session', 'check_in', 20, 3, 'monthly', 3, 3],
  ] },
  { id: 'learning', label: 'Course or school', match: /\b(courses?|schools?|class(es|room)?|learn(ing)?|lessons?|stud(y|ying|ents?)|tutor(ing|ials?)?|languages?|homework|university|exams?|revision|reading|books?)\b/i, rows: [
    ['Lesson of the day', 'finish a lesson and pass a 3-question quiz', 'quiz', 15, 2, 'daily', 3, 3],
    ['Teach it back', 'explain one idea to someone else and log it', 'action', 15, 3, 'weekly', 2, 3],
    ['Finish the unit', 'pass the end-of-unit quiz', 'quiz', 40, 3, 'monthly', 3, 2],
  ] },
  { id: 'app', label: 'App or SaaS', match: /\b(apps?|saas|software|tools?|platforms?|startups?|products?|websites?|dashboards?|plugins?)\b/i, rows: [
    ['First win', 'finish setup and get your first result', 'action', 10, 2, 'once', 3, 3],
    ['Weekly check-in', 'finish the main task of the product this week', 'action', 15, 2, 'weekly', 3, 3],
    ['Try a new feature', 'use a feature you have not used before', 'action', 10, 2, 'monthly', 2, 3],
    FRIEND,
  ] },
  { id: 'game', label: 'Game', match: /\b(games?|gaming|esports?|guilds?|tournaments?|minecraft|roblox)\b/i, rows: [
    ['Daily mission', 'complete today’s mission', 'action', 15, 2, 'daily', 3, 2],
    ['Beat your best', 'beat your own best score this week', 'action', 25, 3, 'weekly', 3, 2],
    ['Squad up', 'finish a match with a friend', 'action', 20, 2, 'weekly', 3, 3],
  ] },
  { id: 'community', label: 'Community', match: /\b(communit(y|ies)|clubs?|discord|telegram|dao|members?(hip)?|charit(y|ies)|volunteer(s|ing)?|church|neighbou?rhood)\b/i, rows: [
    ['Help someone', 'answer a question another member asked', 'action', 10, 2, 'weekly', 3, 3],
    ['Introduce yourself', 'post an introduction', 'action', 5, 2, 'once', 3, 3],
    ['Be there', 'check in at a meetup or call', 'check_in', 25, 2, 'monthly', 3, 2],
    FRIEND,
  ] },
  { id: 'event', label: 'Event', match: /\b(events?|conferences?|festivals?|meetups?|hackathons?|weddings?|part(y|ies)|gigs?|concerts?|expo)\b/i, rows: [
    ['Be there', 'check in at the door with the event QR', 'check_in', 25, 2, 'once', 3, 3],
    ['Meet five people', 'scan the QR of five people you talk to', 'scan', 30, 3, 'once', 3, 3],
    ['Visit every stand', 'scan the QR at each stand', 'scan', 30, 2, 'once', 2, 3],
    ['What did you learn', 'pass a short quiz after a session', 'quiz', 10, 2, 'once', 2, 3],
  ] },
  { id: 'team', label: 'Team or work', match: /\b(teams?|work(place)?|office|employees?|staff|onboarding|sales|meetings?|projects?|compan(y|ies)|business)\b/i, rows: [
    ['Focus block', 'complete a 45-minute focus block and log it', 'action', 45, 2, 'daily', 3, 2],
    ['Unblock a teammate', 'help a teammate finish something stuck', 'action', 20, 2, 'weekly', 3, 3],
    ['Ship and share', 'show the team something you finished', 'action', 15, 2, 'weekly', 2, 3],
  ] },
  { id: 'home', label: 'Home or habits', match: /\b(homes?|house|chores?|clean(ing)?|habits?|famil(y|ies)|kids?|sav(e|ing|ings)|budget(ing)?|garden(ing)?|morning|routines?|walk(s|ing)?|water|sleep)\b/i, rows: [
    ['Daily habit', 'do it today and log it', 'action', 10, 2, 'daily', 3, 3],
    ['Bin night', 'scan the QR on the bins after taking them out', 'scan', 10, 1, 'weekly', 2, 3],
    ['Weekly reset', 'finish the weekly tidy-up and log it', 'action', 30, 2, 'weekly', 3, 3],
  ] },
];

export const kitById = (id: string | null) => KITS.find((k) => k.id === id) ?? null;
export const kitFor = (topic: string) => KITS.find((k) => k.match.test(topic)) ?? null;

export const actionsFromKit = (kit: Kit): FeatureAction[] => kit.rows.map((r) => toAction(r, `From the ${kit.label.toLowerCase()} starter kit.`));

/** Works for anything with no closer kit: do it, keep at it, get better, bring someone. */
export function actionsForTopic(topic: string): FeatureAction[] {
  const kit = kitFor(topic);
  if (kit) return actionsFromKit(kit);
  const why = 'From the general starter kit.';
  return [
    toAction(['Show up', `spend 15 minutes on ${topic} and log it`, 'action', 15, 2, 'daily', 3, 3], why),
    toAction(['Hit the weekly goal', `reach your weekly goal for ${topic}`, 'action', 30, 3, 'weekly', 3, 3], why),
    toAction(['Level up', `learn one new thing about ${topic} and pass a short quiz`, 'quiz', 15, 2, 'weekly', 2, 3], why),
    toAction(['Bring someone', `do ${topic} with someone new`, 'action', 20, 2, 'monthly', 3, 3], why),
  ];
}
