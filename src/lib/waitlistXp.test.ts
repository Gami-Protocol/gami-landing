import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { beforeEach, describe, expect, it } from 'vitest';

/** Runs the real migration in an in-memory Postgres, on the columns it uses from the live table. */
const MIGRATION = readFileSync('supabase/migrations/20261222150000_waitlist_xp.sql', 'utf8');
let db: PGlite;

beforeEach(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    create table public.waitlist (
      id uuid primary key default gen_random_uuid(), email text unique not null,
      referral_code text unique, referred_by text, created_at timestamptz not null default now());
    insert into public.waitlist (email, referral_code) values ('old@x.co', 'OLD');
  `);
  await db.exec(MIGRATION);
}, 30000);

const join = (name: string, by: string | null = null) =>
  db.query('insert into public.waitlist (email, referral_code, referred_by) values ($1, $2, $3)', [`${name}@x.co`, name.toUpperCase(), by]);
const quests = async (code: string) =>
  (await db.query<{ q: Record<string, number> | null }>('select public.waitlist_quests($1) q', [code])).rows[0]?.q ?? null;

describe('waitlist XP', () => {
  it('pays for joining, including people already on the list', async () => {
    await join('ann');
    expect((await quests('ann'))?.xp).toBe(50);
    expect((await quests('OLD'))?.xp).toBe(50);
    expect(await quests('NOPE')).toBeNull();
  });

  it('pays the inviter for each friend, up to the cap in the window', async () => {
    await join('ann');
    for (let i = 0; i < 7; i++) await join(`f${i}`, 'ANN');
    expect(await quests('ANN')).toMatchObject({ xp: 50 + 5 * 150, friends: 5, friends_in_window: 5, friend_cap: 5, cap_days: 7 });

    await db.exec("update public.waitlist_xp set created_at = now() - interval '8 days'");
    await join('later', 'ANN');
    expect(await quests('ANN')).toMatchObject({ friends: 6, friends_in_window: 1 });
  });

  it('uses a changed cap straight away', async () => {
    await db.exec('update public.waitlist_xp_settings set friend_cap = 1');
    await join('ann');
    await join('f1', 'ANN');
    await join('f2', 'ANN');
    expect((await quests('ANN'))?.friends).toBe(1);
  });

  it('ignores self-invites, unknown codes and referrals added later', async () => {
    await join('ann', 'ANN');
    await join('bob', 'GHOST');
    await db.exec("update public.waitlist set referred_by = 'ANN' where email = 'bob@x.co'");
    expect((await quests('ANN'))?.xp).toBe(50);
    expect((await quests('BOB'))?.xp).toBe(50);
  });

  it('still lets people join when XP fails', async () => {
    await db.exec('drop table public.waitlist_xp cascade');
    await join('ann');
    expect((await db.query("select 1 from public.waitlist where email = 'ann@x.co'")).rows).toHaveLength(1);
  });

  it('shows browsers the totals and nothing else', async () => {
    await db.exec('set role anon');
    expect((await quests('OLD'))?.xp).toBe(50);
    await expect(db.query('select * from public.waitlist_xp')).rejects.toThrow(/permission denied/);
    await expect(db.query('update public.waitlist_xp_settings set friend_cap = 99')).rejects.toThrow(/permission denied/);
  });
});
