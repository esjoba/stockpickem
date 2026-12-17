/**
 * The emails Ticker League sends: league or game invite, welcome, trade
 * proposal and its answer, and the lineup reminder. Each template takes plain,
 * already formatted values and returns a subject, an HTML body with inline
 * styles (as mail clients need) and a plain-text body.
 *
 * No imports, so the Supabase functions (Deno) and the app's tests (Node) can
 * both load it. Colours match `src/design/tokens.ts`.
 */

export interface Email {
  subject: string;
  html: string;
  text: string;
}

const C = {
  page: '#F7F8FA',
  card: '#FFFFFF',
  line: '#EFF1F5',
  border: '#E2E5EB',
  ink: '#10131C',
  slate: '#4B5164',
  fog: '#5F6577',
  royal: '#283477',
  royalMuted: '#E9EBF5',
  gain: '#2B7350',
  gainMuted: '#E7F2EC',
  warn: '#8A6200',
  warnMuted: '#FFF4D6',
};
const FONT = "Inter, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

/** Escapes a value for HTML text or a double-quoted attribute. */
export function esc(value: string | number): string {
  return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

const p = (html: string, size = 15, color = C.slate) =>
  `<p style="margin:0 0 14px;font-size:${size}px;line-height:1.55;color:${color};">${html}</p>`;

const small = (html: string) => p(html, 13, C.fog);

function button(label: string, href: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 16px;"><tr><td style="border-radius:10px;background:${C.royal};"><a href="${esc(href)}" style="display:inline-block;padding:13px 22px;font-family:${FONT};font-size:15px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:10px;">${esc(label)}</a></td></tr></table>`;
}

function facts(rows: [string, string][]): string {
  const tr = rows
    .map(
      ([k, v]) =>
        `<tr><td style="padding:9px 12px 9px 0;border-top:1px solid ${C.line};font-size:14px;color:${C.fog};width:38%;vertical-align:top;">${esc(k)}</td><td style="padding:9px 0;border-top:1px solid ${C.line};font-size:14px;font-weight:600;color:${C.ink};vertical-align:top;">${esc(v)}</td></tr>`,
    )
    .join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 18px;border-collapse:collapse;">${tr}</table>`;
}

function badge(mark: string, color: string, bg: string): string {
  return `<span style="display:inline-block;width:20px;height:20px;line-height:20px;border-radius:10px;background:${bg};color:${color};font-size:12px;font-weight:800;text-align:center;">${mark}</span>`;
}

interface Layout {
  /** The line most inboxes show after the subject. */
  preheader: string;
  heading: string;
  /** Trusted HTML built from the helpers above. */
  body: string;
  foot: string;
}

function layout({ preheader, heading, body, foot }: Layout): string {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(heading)}</title></head>
<body style="margin:0;padding:0;background:${C.page};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.page};"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:${C.card};border:1px solid ${C.border};border-radius:12px;font-family:${FONT};">
<tr><td style="padding:18px 28px;border-bottom:1px solid ${C.line};font-size:17px;font-weight:800;color:${C.ink};"><span style="display:inline-block;width:26px;height:26px;line-height:26px;border-radius:7px;background:${C.royal};color:#D9A441;font-size:14px;text-align:center;vertical-align:middle;margin-right:8px;">&#9733;</span>Ticker League</td></tr>
<tr><td style="padding:28px;">
<h1 style="margin:0 0 10px;font-size:24px;line-height:1.15;color:${C.ink};font-weight:800;">${esc(heading)}</h1>
${body}
</td></tr>
<tr><td style="padding:16px 28px 22px;border-top:1px solid ${C.line};font-size:12px;line-height:1.5;color:${C.fog};">${foot}</td></tr>
</table></td></tr></table></body></html>`;
}

const settingsLink = (url: string, label: string) => `<a href="${esc(url)}" style="color:${C.royal};">${esc(label)}</a>`;

// Invite

export interface InviteEmail {
  /** The inviter's own name, if known, else their team name. */
  inviter: string;
  inviterTeam?: string;
  link: string;
  code: string;
  league?: {
    name: string;
    teamCount: number;
    joined: number;
    /** e.g. "Sunday 27 December, 20:00 CET". Absent: no time set yet. */
    draft?: string;
    /** e.g. "Monday 4 January". */
    weekOne: string;
    /** e.g. "Top 4, over the last 2 weeks". */
    playoffs: string;
  };
}

export function inviteEmail(e: InviteEmail): Email {
  const { inviter, league } = e;
  const intro =
    'Ticker League is fantasy sports for the S&P 500. Draft 14 stocks, start 10 each week and play a friend head to head on real prices. No money on the line.';
  const foot = `You got this email because ${esc(inviter)} invited this address. If you don't know them, you can ignore it.`;
  const codeLine = `Or open Ticker League and enter invite code ${e.code}. The invite only works for this email address.`;
  if (!league) {
    const heading = `${inviter} invited you to Ticker League`;
    return {
      subject: heading,
      html: layout({
        preheader: 'Pick S&P 500 stocks each week and play your friends head to head.',
        heading,
        body: p(esc(intro)) + button('Create your account', e.link) + small(esc(codeLine)),
        foot,
      }),
      text: `${heading}\n\n${intro}\n\nCreate your account: ${e.link}\n\n${codeLine}`,
    };
  }
  const heading = `${inviter} invited you to ${league.name}`;
  const rows: [string, string][] = [
    ['Invited by', e.inviterTeam ? `${inviter}, manager of ${e.inviterTeam}` : inviter],
    ['Teams', `${league.joined} of ${league.teamCount} have joined`],
    ['Draft', league.draft ?? 'Time not set yet'],
    ['Season', `Week 1 starts ${league.weekOne}`],
    ['Playoffs', league.playoffs],
  ];
  const label = `Join ${league.name}`;
  return {
    subject: heading,
    html: layout({
      preheader: league.draft
        ? `${league.joined} of ${league.teamCount} teams are in. The draft is ${league.draft}.`
        : `${league.joined} of ${league.teamCount} teams are in.`,
      heading,
      body: p(esc(intro)) + facts(rows) + button(label, e.link) + small(esc(codeLine)),
      foot,
    }),
    text: `${heading}\n\n${intro}\n\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\n${label}: ${e.link}\n\n${codeLine}`,
  };
}

// Welcome

export interface WelcomeEmail {
  team: string;
  league: string;
  /** This team's place in the order of joining, and the league size. */
  joinedAs: number;
  teamCount: number;
  /** e.g. "Sunday 27 December, 20:00 CET". Absent: the draft has happened. */
  draft?: string;
  /** e.g. "Sunday 3 January at 23:59 CET". */
  firstLock: string;
  playoffTeams: number;
  teamUrl: string;
  settingsUrl: string;
  /** e.g. "Sundays at 20:00 CET". Absent: reminders are off. */
  reminderAt?: string;
}

export function welcomeEmail(e: WelcomeEmail): Email {
  const steps: [string, string][] = [
    e.draft
      ? [`Draft on ${e.draft}.`, 'A snake draft of 14 stocks each. The room opens 10 minutes before, and autopick steps in if you\u2019re away.']
      : ['Your roster is ready.', 'The draft is done, so your 14 stocks are waiting on your team page.'],
    ['Play the December warm-up.', 'After the draft your team plays live on real prices until the season starts. None of it counts.'],
    ['Set your Week 1 lineup.', `Start 10 stocks and star one hero, who scores double. Lineups lock ${e.firstLock}.`],
  ];
  const list = steps
    .map(
      ([b, rest], i) =>
        `<tr><td style="width:40px;vertical-align:top;padding:0 0 14px;">${badge(String(i + 1), C.royal, C.royalMuted)}</td><td style="vertical-align:top;padding:0 0 14px;font-size:15px;line-height:1.55;color:${C.slate};"><strong style="color:${C.ink};">${esc(b)}</strong> ${esc(rest)}</td></tr>`,
    )
    .join('');
  const heading = `Welcome to ${e.league}`;
  const intro = `${e.team} is team ${e.joinedAs} of ${e.teamCount}. Here's how your first weeks go.`;
  const score = `Your league score is half head-to-head wins and half average weekly points. The top ${e.playoffTeams} meet in the playoffs.`;
  const label = `Open ${e.team}`;
  const reminder = e.reminderAt ? `Lineup reminders are on for ${e.reminderAt}.` : 'Lineup reminders are off.';
  return {
    subject: `You're in ${e.league}, ${e.team}`,
    html: layout({
      preheader: e.draft ? `Your draft is ${e.draft}. Here's what happens next.` : 'Your roster is ready. Here\u2019s what happens next.',
      heading,
      body:
        p(esc(intro)) +
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 4px;">${list}</table>` +
        button(label, e.teamUrl) +
        small(esc(score)),
      foot: `${esc(reminder)} ${settingsLink(e.settingsUrl, 'Change email settings')}`,
    }),
    text: `${heading}\n\n${intro}\n\n${steps.map(([b, rest], i) => `${i + 1}. ${b} ${rest}`).join('\n')}\n\n${label}: ${e.teamUrl}\n\n${score}\n\n${reminder} Change email settings: ${e.settingsUrl}`,
  };
}

// Trade proposal

export interface TradeStock {
  symbol: string;
  name: string;
  sector: string;
  /** Points a week last season, already rounded. */
  pointsPerWeek: number;
}

export interface TradeProposalEmail {
  fromTeam: string;
  fromManager: string;
  league: string;
  get: TradeStock;
  give: TradeStock;
  /** The week the trade applies from if accepted now, e.g. 3. */
  appliesFrom: number;
  /** e.g. "Sunday 17 January at 23:59 CET". */
  lock: string;
  /** When the offer lapses, e.g. "when Week 3 locks" or "Tuesday 12 January at 10:00 CET". */
  expires: string;
  reviewUrl: string;
  settingsUrl: string;
}

function stockBox(label: string, s: TradeStock): string {
  return `<td width="46%" style="border:1px solid ${C.border};border-radius:10px;padding:12px 14px;vertical-align:top;">
<div style="font-size:12px;font-weight:600;color:${C.fog};">${esc(label)}</div>
<div style="font-size:18px;font-weight:800;color:${C.ink};margin-top:2px;">${esc(s.symbol)}</div>
<div style="font-size:13px;color:${C.slate};">${esc(s.name)}, ${esc(s.sector)}</div>
<div style="font-size:13px;font-weight:600;color:${C.ink};margin-top:6px;">${esc(s.pointsPerWeek)} pts a week last season</div></td>`;
}

export function tradeProposalEmail(e: TradeProposalEmail): Email {
  const heading = `${e.fromTeam} wants to trade`;
  const intro = `${e.fromManager} offers a one-for-one trade in ${e.league}.`;
  const applies = `Both teams stay within their sector spots. If you accept, it applies from Week ${e.appliesFrom}, which locks ${e.lock}.`;
  const lapse = `The offer ends ${e.expires}, or sooner if either team drops one of the stocks.`;
  return {
    subject: `${e.fromTeam} offers ${e.get.name} for your ${e.give.name}`,
    html: layout({
      preheader: `${e.league} trade. The offer ends ${e.expires}.`,
      heading,
      body:
        p(esc(intro)) +
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 18px;border-collapse:separate;"><tr>${stockBox('You get', e.get)}<td width="8%" align="center" style="font-size:20px;color:${C.fog};">&#8644;</td>${stockBox('You give', e.give)}</tr></table>` +
        p(esc(applies)) +
        button('Review the trade', e.reviewUrl) +
        small(esc(lapse)),
      foot: `Trade emails are on. ${settingsLink(e.settingsUrl, 'Change email settings')}`,
    }),
    text: `${heading}\n\n${intro}\n\nYou get: ${e.get.symbol}, ${e.get.name} (${e.get.pointsPerWeek} pts a week last season)\nYou give: ${e.give.symbol}, ${e.give.name} (${e.give.pointsPerWeek} pts a week last season)\n\n${applies}\n\nReview the trade: ${e.reviewUrl}\n\n${lapse}\n\nChange email settings: ${e.settingsUrl}`,
  };
}

export interface TradeAnswerEmail {
  toTeam: string;
  byTeam: string;
  league: string;
  accepted: boolean;
  get: string;
  give: string;
  /** The week the trade applies from, when accepted. */
  appliesFrom?: number;
  teamUrl: string;
  settingsUrl: string;
}

/** Back to the manager who proposed: the other side accepted or declined. */
export function tradeAnswerEmail(e: TradeAnswerEmail): Email {
  const verb = e.accepted ? 'accepted' : 'declined';
  const heading = `${e.byTeam} ${verb} your trade`;
  const line = e.accepted
    ? `You get ${e.get} for ${e.give} in ${e.league}, from Week ${e.appliesFrom}.`
    : `${e.give} stays on ${e.toTeam} in ${e.league}.`;
  return {
    subject: heading,
    html: layout({
      preheader: line,
      heading,
      body: p(esc(line)) + small(settingsLink(e.teamUrl, `Open ${e.toTeam}`)),
      foot: `Trade emails are on. ${settingsLink(e.settingsUrl, 'Change email settings')}`,
    }),
    text: `${heading}\n\n${line}\n\nOpen ${e.toTeam}: ${e.teamUrl}\n\nChange email settings: ${e.settingsUrl}`,
  };
}

// Lineup reminder

export interface LineupReminderEmail {
  team: string;
  opponent: string;
  league: string;
  week: number;
  /** e.g. "tonight, Sunday 17 January, at 23:59 CET". */
  lock: string;
  /** For the subject, e.g. "tonight". */
  lockShort: string;
  /** Name of the first starter, who is the hero when none is starred. */
  noHeroFirstStarter?: string;
  emptySpots: number;
  /** Bench stock names that could fill an empty spot. */
  canFill: string[];
  /** e.g. ["Information Technology: 4 starters, 3 spots"]. */
  overSpots: string[];
  /** The checks that passed, e.g. "10 starters set, within your sector spots". */
  passed: string[];
  /** e.g. "Bull Run is 2nd in the table, you are 4th." */
  standing?: string;
  lineupUrl: string;
  settingsUrl: string;
  /** e.g. "Sundays at 20:00 CET". */
  reminderAt: string;
}

export function lineupReminderEmail(e: LineupReminderEmail): Email {
  const warn: [string, string][] = [];
  if (e.noHeroFirstStarter) warn.push(['No hero starred.', `${e.noHeroFirstStarter}, your first starter, will score double.`]);
  if (e.emptySpots > 0) {
    const spots = e.emptySpots === 1 ? '1 starting spot is empty.' : `${e.emptySpots} starting spots are empty.`;
    warn.push([spots, e.canFill.length ? `${e.canFill.slice(0, 3).join(', ')} could start.` : 'Add a stock to fill it.']);
  }
  for (const o of e.overSpots) warn.push(['Over your sector spots.', `${o}. Bench one before the lock.`]);
  const rows = [
    ...warn.map(([b, rest]) => ({ ok: false, b, rest })),
    ...e.passed.map((b) => ({ ok: true, b, rest: '' })),
  ];
  const list = rows
    .map(
      (r) =>
        `<tr><td style="width:30px;padding:10px 0;border-top:1px solid ${C.line};vertical-align:top;">${r.ok ? badge('&#10003;', C.gain, C.gainMuted) : badge('!', C.warn, C.warnMuted)}</td><td style="padding:10px 0;border-top:1px solid ${C.line};font-size:14px;line-height:1.5;color:${C.slate};"><strong style="color:${C.ink};">${esc(r.b)}</strong> ${esc(r.rest)}</td></tr>`,
    )
    .join('');
  const n = warn.length;
  const subject = n
    ? `Week ${e.week} locks ${e.lockShort}: ${n === 1 ? '1 thing' : `${n} things`} to check`
    : `Week ${e.week} locks ${e.lockShort}: your lineup is set`;
  const heading = `${e.team} vs. ${e.opponent}`;
  const intro = `Week ${e.week} in ${e.league} locks ${e.lock}.`;
  const foot = `You get this on ${e.reminderAt} when something needs a look, and always before Week 1.`;
  return {
    subject,
    html: layout({
      preheader: `${heading}. Lineups lock ${e.lock}.`,
      heading,
      body:
        p(esc(intro)) +
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 18px;border-collapse:collapse;">${list}</table>` +
        button('Set your lineup', e.lineupUrl) +
        (e.standing ? small(esc(e.standing)) : ''),
      foot: `${esc(foot)} ${settingsLink(e.settingsUrl, 'Change the time or turn it off')}`,
    }),
    text: `${heading}\n\n${intro}\n\n${rows.map((r) => `${r.ok ? '[ok]' : '[!]'} ${r.b}${r.rest ? ` ${r.rest}` : ''}`).join('\n')}\n\nSet your lineup: ${e.lineupUrl}${e.standing ? `\n\n${e.standing}` : ''}\n\n${foot} Change it: ${e.settingsUrl}`,
  };
}
