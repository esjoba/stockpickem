// Sends an invite: to the game, or to a league the caller runs.
// Deploy: supabase functions deploy send-invite
// Secrets: SITE_URL (where the app is served), and optionally RESEND_API_KEY
// and INVITE_FROM to send the email. Without Resend the link is returned for
// the inviter to share. The service role key comes from the platform and never
// reaches the app.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { inviteEmail, type InviteEmail } from '../_shared/emails.ts';

/** The game's clock runs on Central European time. */
const ZONE = 'Europe/Paris';

/** e.g. "Sunday 27 December, 20:00 CET". */
function cetMoment(ms: number): string {
  const d = new Date(ms);
  const day = new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, weekday: 'long', day: 'numeric', month: 'long' }).format(d);
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);
  const summer = new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, timeZoneName: 'longOffset' }).format(d).includes('+02');
  return `${day}, ${time} ${summer ? 'CEST' : 'CET'}`;
}

/**
 * Week 1's Monday: the first Monday on or after 1 January, or 1 February for
 * a ten-month league. A league that plays two seasons a year starts its
 * second on the first Monday on or after 1 July.
 */
function weekOne(season: number, format: string | undefined, now: Date): string {
  const secondHalf = format === 'twoSeasons' && now.getUTCMonth() >= 5 && now.getUTCMonth() <= 10;
  const d = new Date(Date.UTC(season, secondHalf ? 6 : format === 'tenMonths' ? 1 : 0, 1));
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(d);
}

interface StoredSettings {
  teamCount?: number;
  format?: string;
  draftAt?: number;
  playoffTeams?: number;
}

function leagueFacts(name: string, settings: StoredSettings, joined: number): NonNullable<InviteEmail['league']> {
  const now = new Date();
  const season = now.getUTCMonth() === 11 ? now.getUTCFullYear() + 1 : now.getUTCFullYear();
  const top = settings.playoffTeams ?? 4;
  const weeks = Math.ceil(Math.log2(top));
  return {
    name,
    teamCount: settings.teamCount ?? 10,
    joined,
    draft: settings.draftAt && settings.draftAt > now.getTime() ? cetMoment(settings.draftAt) : undefined,
    weekOne: weekOne(season, settings.format, now),
    playoffs: `Top ${top}, over the last ${weeks === 1 ? 'week' : `${weeks} weeks`}`,
  };
}

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function code(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

  const url = Deno.env.get('SUPABASE_URL')!;
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const jwt = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
  const { data: userData } = await admin.auth.getUser(jwt);
  const user = userData?.user;
  if (!user) return json({ error: 'Sign in to invite friends.' }, 401);

  const { email, league_id } = (await req.json().catch(() => ({}))) as { email?: string; league_id?: string };
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: 'Enter a valid email.' }, 400);

  const { data: profile } = await admin.from('profiles').select('team_name').eq('id', user.id).single();
  let league: InviteEmail['league'];
  if (league_id) {
    const { data: row } = await admin.from('leagues').select('name, admin_id, settings').eq('id', league_id).single();
    if (!row || row.admin_id !== user.id) return json({ error: 'Only the league admin can invite to it.' }, 403);
    const { count } = await admin.from('league_members').select('user_id', { count: 'exact', head: true }).eq('league_id', league_id);
    league = leagueFacts(row.name, (row.settings ?? {}) as StoredSettings, count ?? 1);
  }

  const invite = code();
  const { error } = await admin.from('invites').insert({ code: invite, inviter_id: user.id, email: email.trim().toLowerCase(), league_id: league_id ?? null });
  if (error) return json({ error: error.message }, 500);

  const link = `${Deno.env.get('SITE_URL') ?? ''}/invite/${invite}`;
  const resend = Deno.env.get('RESEND_API_KEY');
  let emailed = false;
  if (resend) {
    const mail = inviteEmail({ inviter: profile?.team_name ?? 'A friend', link, code: invite, league });
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${resend}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: Deno.env.get('INVITE_FROM') ?? "Ticker League <invites@example.com>",
        to: email,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
      }),
    });
    emailed = res.ok;
  }
  return json({ code: invite, link, emailed });
});
