// Sends an invite: to the game, or to a league the caller runs.
// Deploy: supabase functions deploy send-invite
// Secrets: SITE_URL (where the app is served), and optionally RESEND_API_KEY
// and INVITE_FROM to send the email. Without Resend the link is returned for
// the inviter to share. The service role key comes from the platform and never
// reaches the app.
import { createClient } from 'npm:@supabase/supabase-js@2';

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
  let leagueName: string | undefined;
  if (league_id) {
    const { data: league } = await admin.from('leagues').select('name, admin_id').eq('id', league_id).single();
    if (!league || league.admin_id !== user.id) return json({ error: 'Only the league admin can invite to it.' }, 403);
    leagueName = league.name;
  }

  const invite = code();
  const { error } = await admin.from('invites').insert({ code: invite, inviter_id: user.id, email: email.trim().toLowerCase(), league_id: league_id ?? null });
  if (error) return json({ error: error.message }, 500);

  const link = `${Deno.env.get('SITE_URL') ?? ''}/invite/${invite}`;
  const resend = Deno.env.get('RESEND_API_KEY');
  let emailed = false;
  if (resend) {
    const who = profile?.team_name ?? 'A friend';
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${resend}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: Deno.env.get('INVITE_FROM') ?? "Stock Pick'em <invites@example.com>",
        to: email,
        subject: leagueName ? `${who} invited you to ${leagueName}` : `${who} invited you to Stock Pick'em`,
        text: `${who} invited you to play Stock Pick'em${leagueName ? ` in ${leagueName}` : ''}: pick S&P 500 stocks each week and play your friends head to head.\n\nSign up here: ${link}`,
      }),
    });
    emailed = res.ok;
  }
  return json({ code: invite, link, emailed });
});
