/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { esc, inviteEmail, lineupReminderEmail, tradeAnswerEmail, tradeProposalEmail, welcomeEmail } from './emails';

const league = {
  name: 'Wall Street Wolves',
  teamCount: 10,
  joined: 7,
  draft: 'Sunday 27 December, 20:00 CET',
  weekOne: 'Monday 4 January',
  playoffs: 'Top 4, over the last 2 weeks',
};

test('invite emails name the league, the link and the code', () => {
  const m = inviteEmail({ inviter: 'Bull Run', link: 'https://app.test/invite/K7PM3QXA', code: 'K7PM3QXA', league });
  assert.equal(m.subject, 'Bull Run invited you to Wall Street Wolves');
  for (const part of ['Join Wall Street Wolves', 'href="https://app.test/invite/K7PM3QXA"', 'K7PM3QXA', '7 of 10 have joined', 'Sunday 27 December, 20:00 CET']) {
    assert.ok(m.html.includes(part), part);
  }
  assert.ok(m.text.includes('Join Wall Street Wolves: https://app.test/invite/K7PM3QXA'));

  const game = inviteEmail({ inviter: 'Bull Run', link: 'https://app.test/invite/ABC', code: 'ABC' });
  assert.equal(game.subject, "Bull Run invited you to Stock Pick'em");
  assert.ok(game.html.includes('Create your account'));
  assert.ok(!game.html.includes('Playoffs'));
});

test('names from players are escaped', () => {
  assert.equal(esc(`<b>"Tom's"</b> & co`), '&lt;b&gt;&quot;Tom&#39;s&quot;&lt;/b&gt; &amp; co');
  const m = inviteEmail({ inviter: '<script>x</script>', link: 'https://app.test/i/1', code: '1', league: { ...league, name: 'A&B' } });
  assert.ok(!m.html.includes('<script>x'));
  assert.ok(m.html.includes('A&amp;B'));
});

test('welcome lists the draft, or a ready roster once it has happened', () => {
  const base = {
    team: 'Night Owls',
    league: 'Wall Street Wolves',
    joinedAs: 8,
    teamCount: 10,
    firstLock: 'Sunday 3 January at 23:59 CET',
    playoffTeams: 4,
    teamUrl: 'https://app.test/team',
    settingsUrl: 'https://app.test/settings',
    reminderAt: 'Sundays at 20:00 CET',
  };
  const before = welcomeEmail({ ...base, draft: 'Sunday 27 December, 20:00 CET' });
  assert.equal(before.subject, "You're in Wall Street Wolves, Night Owls");
  assert.ok(before.html.includes('Draft on Sunday 27 December, 20:00 CET.'));
  assert.ok(before.html.includes('Open Night Owls'));
  const after = welcomeEmail(base);
  assert.ok(after.html.includes('Your roster is ready.'));
  assert.ok(!after.html.includes('Draft on'));
});

test('trade proposals send the manager to review in the app', () => {
  const m = tradeProposalEmail({
    fromTeam: 'Bull Run',
    fromManager: 'Bull Run',
    league: 'Wall Street Wolves',
    get: { symbol: 'NVDA', name: 'Nvidia', sector: 'Information Technology', pointsPerWeek: 5.3 },
    give: { symbol: 'MSFT', name: 'Microsoft', sector: 'Information Technology', pointsPerWeek: 4.1 },
    appliesFrom: 3,
    lock: 'Sunday 17 January at 23:59 CET',
    expires: 'when Week 3 locks',
    reviewUrl: 'https://app.test/trade/1',
    settingsUrl: 'https://app.test/settings',
  });
  assert.equal(m.subject, 'Bull Run offers Nvidia for your Microsoft');
  assert.ok(m.html.includes('Review the trade'));
  assert.ok(!/accept/i.test(m.html.replace('If you accept', '')), 'no accept button in the email');
  assert.ok(m.text.includes('The offer ends when Week 3 locks'));

  const yes = tradeAnswerEmail({ toTeam: 'Bull Run', byTeam: 'Night Owls', league: 'Wall Street Wolves', accepted: true, get: 'Microsoft', give: 'Nvidia', appliesFrom: 3, teamUrl: 'u', settingsUrl: 's' });
  assert.equal(yes.subject, 'Night Owls accepted your trade');
  const no = tradeAnswerEmail({ toTeam: 'Bull Run', byTeam: 'Night Owls', league: 'Wall Street Wolves', accepted: false, get: 'Microsoft', give: 'Nvidia', teamUrl: 'u', settingsUrl: 's' });
  assert.equal(no.subject, 'Night Owls declined your trade');
});

test('lineup reminders count what needs a look', () => {
  const base = {
    team: 'Night Owls',
    opponent: 'Bull Run',
    league: 'Wall Street Wolves',
    week: 3,
    lock: 'tonight, Sunday 17 January, at 23:59 CET',
    lockShort: 'tonight',
    emptySpots: 0,
    canFill: [],
    overSpots: [],
    passed: ['10 starters set, within your sector spots.'],
    lineupUrl: 'https://app.test/team',
    settingsUrl: 'https://app.test/settings',
    reminderAt: 'Sundays at 20:00 CET',
  };
  const two = lineupReminderEmail({ ...base, noHeroFirstStarter: 'Apple', emptySpots: 1, canFill: ['Exxon Mobil'], passed: [] });
  assert.equal(two.subject, 'Week 3 locks tonight: 2 things to check');
  assert.ok(two.html.includes('Apple, your first starter, will score double.'));
  assert.ok(two.html.includes('Exxon Mobil could start.'));
  const none = lineupReminderEmail({ ...base, week: 1 });
  assert.equal(none.subject, 'Week 1 locks tonight: your lineup is set');
});
