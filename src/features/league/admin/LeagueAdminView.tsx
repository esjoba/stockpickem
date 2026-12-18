/**
 * Everything a league admin runs: the name, who is in the league and who may
 * run it, invites, how people join, the draft time and pick clock, and scoring.
 * Changes apply as they are made, except the name and draft time, which save
 * with a button so a half-typed value never shows up in the league.
 */
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useState } from 'react';

import {
  Avatar,
  Badge,
  Button,
  Card,
  Chip,
  ConfirmDialog,
  Divider,
  InfoButton,
  InfoNote,
  Menu,
  Row,
  Segmented,
  Stack,
  Stepper,
  Text,
  TextField,
  countdown,
  localMoment,
  toast,
} from '@/design';
import { auth, isEmail } from '@/auth';
import { nextSeasonOf, redraftMonth, seasonLabel } from '@/domain/calendar';
import { draftLengthMs, draftTimeProblem, PICK_SECONDS, TRADE_EXPIRIES, TRADE_EXPIRY_LABELS, type InvitePolicy, type JoinPolicy, type TradeExpiry } from '@/domain/rules';
import {
  OPEN_SPOT,
  leagueInviteCode,
  nextDraftSeason,
  leagueNameProblem,
  removeProblem,
  toggleAdmin,
  type PendingInvite,
  type Team,
} from '@/game/league';
import { searchPublicTeams } from '@/game/publicGame';
import type { LeagueView } from '@/game/useLeague';
import { actions, useAppState } from '@/state/store';
import { ScoringSummary } from '@/features/ScoringSummary';

export function LeagueAdminView({ view }: { view: LeagueView }) {
  return (
    <Stack gap="lg">
      <NameCard view={view} />
      <MembersCard view={view} />
      <InviteCard view={view} />
      <JoiningCard view={view} />
      <TradesCard view={view} />
      <DraftCard view={view} />
      <ScoringCard view={view} />
    </Stack>
  );
}

function SectionTitle({ title, info }: { title: string; info?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Stack gap="sm">
      <Row gap="xs" align="center">
        <Text variant="heading">{title}</Text>
        {info ? <InfoButton open={open} onOpenChange={setOpen} accessibilityLabel={`About ${title.toLowerCase()}`} /> : null}
      </Row>
      {info && open ? <InfoNote>{info}</InfoNote> : null}
    </Stack>
  );
}

function NameCard({ view }: { view: LeagueView }) {
  const { league } = view;
  const [name, setName] = useState(league.name);
  const [error, setError] = useState<string>();
  const changed = name.trim() !== league.name;
  const save = () => {
    const problem = leagueNameProblem(name);
    if (problem) return setError(problem);
    actions.editLeague(league.id, { name: name.trim() });
    setName(name.trim());
    toast('League name saved');
  };
  return (
    <Card gap="md">
      <SectionTitle title="League name" />
      <TextField
        kind="name"
        accessibilityLabel="League name"
        value={name}
        onChangeText={(v) => {
          setName(v);
          setError(undefined);
        }}
        error={error}
        onSubmit={save}
        returnKeyType="done"
      />
      {changed ? (
        <Row gap="sm">
          <Button variant="secondary" size="sm" label="Save name" onPress={save} />
          <Button variant="quiet" size="sm" label="Cancel" onPress={() => setName(league.name)} />
        </Row>
      ) : null}
    </Card>
  );
}

type MemberAction = 'admin' | 'remove';

function MembersCard({ view }: { view: LeagueView }) {
  const { league } = view;
  const edits = useAppState().leagueEdits[league.id];
  const [removing, setRemoving] = useState<Team | null>(null);
  const people = league.teams.filter((t) => t.name !== OPEN_SPOT);
  const open = league.teams.length - people.length;

  const act = (team: Team, action: MemberAction) => {
    if (action === 'remove') return setRemoving(team);
    const admins = toggleAdmin(league, team.id);
    if (admins.length === league.adminTeamIds.length) return toast('A league needs at least one admin', 'error');
    actions.editLeague(league.id, { adminTeamIds: admins });
    toast(admins.includes(team.id) ? `${team.manager} is now an admin` : `${team.manager} is no longer an admin`);
  };

  return (
    <Card gap="md">
      <SectionTitle
        title="Teams"
        info="Admins can change everything on this page. A removed team's spot stays in the schedule, played by a computer manager until someone new joins, so every team still plays every week."
      />
      <Stack>
        {league.teams.map((team, i) => {
          const admin = league.adminTeamIds.includes(team.id);
          const items = [
            { key: 'admin', label: admin ? 'Take away admin rights' : 'Make admin' },
            ...(removeProblem(league, team.id) ? [] : [{ key: 'remove', label: 'Remove from league' }]),
          ];
          return (
            <Stack key={team.id}>
              {i > 0 ? <Divider /> : null}
              <Row gap="sm" paddingY="sm" align="center">
                <Avatar initials={team.initials} color={team.color} size="sm" ring={team.isUser} />
                <Stack flex shrink gap="xxs">
                  <Text variant="label" numberOfLines={1} color={team.name === OPEN_SPOT ? 'textMuted' : undefined}>
                    {team.name}
                  </Text>
                  <Text variant="caption" color="textMuted" numberOfLines={1}>
                    {team.isUser ? 'You' : team.manager}
                  </Text>
                </Stack>
                {admin ? <Badge label="Admin" tone="accent" size="sm" /> : null}
                {team.isUser || team.name === OPEN_SPOT ? null : (
                  <Menu
                    trigger={<Text variant="small" color="textMuted">Manage</Text>}
                    items={items}
                    onSelect={(key) => act(team, key as MemberAction)}
                    accessibilityLabel={`Manage ${team.name}`}
                  />
                )}
              </Row>
            </Stack>
          );
        })}
      </Stack>
      {open > 0 ? (
        <Text variant="small" color="textMuted">
          {open === 1 ? 'One open spot. Invite someone to take it.' : `${open} open spots. Invite people to take them.`}
        </Text>
      ) : null}
      <PendingInvites leagueId={league.id} invites={edits?.invites ?? []} />
      <ConfirmDialog
        visible={removing !== null}
        title={`Remove ${removing?.name ?? ''}?`}
        message={`${removing?.manager ?? 'Their manager'} leaves ${league.name}. A computer manager plays the spot, with the same stocks, until someone new joins.`}
        confirmLabel="Remove team"
        destructive
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (!removing) return;
          actions.editLeague(league.id, { removed: [...(edits?.removed ?? []), removing.id] });
          toast(`${removing.name} removed`);
          setRemoving(null);
        }}
      />
    </Card>
  );
}

function PendingInvites({ leagueId, invites }: { leagueId: string; invites: PendingInvite[] }) {
  if (invites.length === 0) return null;
  const cancel = (inv: PendingInvite) =>
    actions.editLeague(leagueId, { invites: invites.filter((i) => !(i.kind === inv.kind && i.to === inv.to)) });
  return (
    <Stack gap="xs">
      <Text variant="label">Invited</Text>
      {invites.map((inv) => (
        <Row key={`${inv.kind}:${inv.to}`} gap="sm" align="center" justify="between">
          <Stack shrink gap="xxs">
            <Text variant="small" numberOfLines={1}>
              {inv.to}
            </Text>
            <Text variant="caption" color="textMuted">
              {`${inv.kind === 'team' ? 'Team' : 'Email'}, waiting to accept`}
            </Text>
          </Stack>
          <Button variant="quiet" size="sm" label="Cancel" onPress={() => cancel(inv)} />
        </Row>
      ))}
    </Stack>
  );
}

type InviteBy = 'team' | 'email' | 'code';

/** Invite by team name, email or the league code. Members see it when the admin lets them invite. */
export function InviteCard({ view }: { view: LeagueView }) {
  const { league } = view;
  const { profile, leagueEdits } = useAppState();
  const invites = leagueEdits[league.id]?.invites ?? [];
  const [by, setBy] = useState<InviteBy>('team');
  const [query, setQuery] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const code = leagueInviteCode(league);
  const inLeague = new Set(league.teams.map((t) => t.name.toLowerCase()));
  const results = searchPublicTeams(query).filter((t) => !inLeague.has(t.name.toLowerCase()));
  const invited = (kind: PendingInvite['kind'], to: string) => invites.some((i) => i.kind === kind && i.to.toLowerCase() === to.toLowerCase());
  const addInvite = (kind: PendingInvite['kind'], to: string) =>
    actions.editLeague(league.id, { invites: [...invites, { kind, to, at: Date.now() }] });

  const sendEmail = async () => {
    const to = email.trim();
    if (!isEmail(to)) return setError('Enter their email.');
    if (!profile) return setError('Sign in to send invites.');
    if (invited('email', to)) return setError('You already invited them.');
    setBusy(true);
    const result = await auth.createInvite({ from: profile, email: to, leagueId: league.id, leagueName: league.name });
    setBusy(false);
    if (!result.ok) return setError(result.error);
    addInvite('email', to);
    setEmail('');
    toast(`Invite sent to ${to}`);
  };

  return (
    <Card gap="md">
      <SectionTitle title="Invite" />
      <Segmented<InviteBy>
        block
        options={[
          { value: 'team', label: 'Find a team' },
          { value: 'email', label: 'Email' },
          { value: 'code', label: 'Invite code' },
        ]}
        value={by}
        onChange={(v) => {
          setBy(v);
          setError(undefined);
        }}
        accessibilityLabel="Invite by"
      />
      {by === 'team' ? (
        <Stack gap="sm">
          <TextField search kind="search" accessibilityLabel="Team name" placeholder="Search team names" value={query} onChangeText={setQuery} />
          {query.trim().length >= 2 && results.length === 0 ? (
            <Text variant="small" color="textMuted">
              No team by that name. Try an email invite instead.
            </Text>
          ) : null}
          {results.map((t) => (
            <Row key={t.id} gap="sm" align="center" justify="between">
              <Stack shrink gap="xxs">
                <Text variant="label" numberOfLines={1}>
                  {t.name}
                </Text>
                <Text variant="caption" color="textMuted">
                  {t.manager}
                </Text>
              </Stack>
              {invited('team', t.name) ? (
                <Badge label="Invited" tone="neutral" size="sm" />
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  label="Invite"
                  onPress={() => {
                    addInvite('team', t.name);
                    toast(`${t.name} invited`);
                  }}
                />
              )}
            </Row>
          ))}
        </Stack>
      ) : null}
      {by === 'email' ? (
        <Stack gap="sm">
          <TextField
            kind="email"
            accessibilityLabel="Their email"
            placeholder="friend@example.com"
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              setError(undefined);
            }}
            error={error}
            onSubmit={sendEmail}
          />
          <Row>
            <Button variant="secondary" size="sm" icon="invite" label="Send invite" loading={busy} onPress={sendEmail} />
          </Row>
        </Stack>
      ) : null}
      {by === 'code' ? (
        <Stack gap="sm">
          <Row gap="md" align="center" justify="between" padding="md" background="sunken" rounded="md">
            <Text variant="title" tabular accessibilityLabel={`Invite code ${code.split('').join(' ')}`}>
              {code}
            </Text>
            <Button
              variant="secondary"
              size="sm"
              label="Copy"
              onPress={async () => {
                await Clipboard.setStringAsync(code);
                toast('Invite code copied');
              }}
            />
          </Row>
          <Text variant="small" color="textMuted">
            Anyone with the code can join from Leagues, Join a league.
          </Text>
          {auth.kind === 'local' && code !== 'DEMO' ? (
            <Card tone="sunken" gap="xs">
              <Badge label="DEV" tone="neutral" />
              <Text variant="small" color="textMuted">
                Leagues you create live on this device until Supabase is connected, so this code works on other devices once leagues sync.
              </Text>
            </Card>
          ) : null}
        </Stack>
      ) : null}
    </Card>
  );
}

const EXPIRY_TOASTS: Record<TradeExpiry, string> = {
  lock: 'Trade offers stand until the next week locks',
  '1d': 'Trade offers stand for 1 day',
  '3d': 'Trade offers stand for 3 days',
  '7d': 'Trade offers stand for 7 days',
};

function TradesCard({ view }: { view: LeagueView }) {
  const { league } = view;
  return (
    <Card gap="md">
      <SectionTitle
        title="Trades"
        info="A trade offer waits for the other manager's answer, then lapses. Until lock means it ends when the next week locks, Sunday 23:59 CET. With a number of days, an offer accepted after a lock applies from the week after."
      />
      <Stack gap="xs">
        <Text variant="label">Offers stand</Text>
        <Segmented<TradeExpiry>
          block
          options={TRADE_EXPIRIES.map((value) => ({ value, label: TRADE_EXPIRY_LABELS[value] }))}
          value={league.settings.tradeExpiry ?? 'lock'}
          onChange={(tradeExpiry) => {
            actions.editLeague(league.id, { tradeExpiry });
            toast(EXPIRY_TOASTS[tradeExpiry]);
          }}
          accessibilityLabel="Trade offers stand"
        />
      </Stack>
    </Card>
  );
}

function JoiningCard({ view }: { view: LeagueView }) {
  const { league } = view;
  const join = league.settings.joinPolicy ?? 'approve';
  const invite = league.settings.invitePolicy ?? 'admins';
  return (
    <Card gap="md">
      <SectionTitle title="Joining" />
      <Stack gap="xs">
        <Text variant="label">New members</Text>
        <Segmented<JoinPolicy>
          block
          options={[
            { value: 'approve', label: 'An admin approves' },
            { value: 'open', label: 'Join straight away' },
          ]}
          value={join}
          onChange={(joinPolicy) => {
            actions.editLeague(league.id, { joinPolicy });
            toast(joinPolicy === 'approve' ? 'New members wait for an admin' : 'New members join straight away');
          }}
          accessibilityLabel="New members"
        />
      </Stack>
      <Stack gap="xs">
        <Text variant="label">Who can invite</Text>
        <Segmented<InvitePolicy>
          block
          options={[
            { value: 'admins', label: 'Admins only' },
            { value: 'members', label: 'Every member' },
          ]}
          value={invite}
          onChange={(invitePolicy) => {
            actions.editLeague(league.id, { invitePolicy });
            toast(invitePolicy === 'admins' ? 'Only admins can invite' : 'Every member can invite');
          }}
          accessibilityLabel="Who can invite"
        />
      </Stack>
    </Card>
  );
}

const DAY_MS = 86_400_000;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** Draft start times step by half an hour. */
const TIME_STEP = 30;
const DEFAULT_MINUTES = 19 * 60;

function midnight(t: number): number {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function clockTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

function pickClockLabel(seconds: number): string {
  return seconds < 60 ? `${seconds} s` : `${seconds / 60} min`;
}

function DraftCard({ view }: { view: LeagueView }) {
  const { league, phase, now, openDraft } = view;
  const saved = league.settings.draftAt;
  const [day, setDay] = useState<number | undefined>(saved !== undefined ? midnight(saved) : undefined);
  const [minutes, setMinutes] = useState(saved !== undefined ? (saved - midnight(saved)) / 60_000 : DEFAULT_MINUTES);
  const [error, setError] = useState<string>();

  const draftable = phase.kind === 'offseason' && openDraft?.status === 'scheduled';
  const firstLock = phase.kind === 'offseason' ? phase.firstLock.getTime() : undefined;
  const days: number[] = [];
  if (firstLock !== undefined) for (let d = midnight(now.getTime()); d < firstLock; d += DAY_MS) days.push(midnight(d + DAY_MS / 2));
  const at = day !== undefined ? day + minutes * 60_000 : undefined;
  const changed = at !== saved;
  const hours = Math.round(draftLengthMs(league.settings) / 3_600_000);
  const savedProblem =
    saved !== undefined && firstLock !== undefined && draftable ? draftTimeProblem(saved, now.getTime(), firstLock, league.settings) : undefined;

  const save = () => {
    if (at === undefined || firstLock === undefined) return setError('Pick a day.');
    const problem = draftTimeProblem(at, now.getTime(), firstLock, league.settings);
    if (problem) return setError(problem);
    actions.editLeague(league.id, { draftAt: at });
    toast(`Draft set for ${localMoment(new Date(at))}`);
  };

  return (
    <Card gap="md">
      <SectionTitle
        title="Draft"
        info={`The draft room opens 10 minutes before the start. Each pick has the pick clock, then autopick steps in. With ${league.teams.length} teams and ${league.settings.rosterSize} rounds it runs at most about ${hours} ${hours === 1 ? 'hour' : 'hours'}, and it has to finish before Week 1 locks.`}
      />
      <Stack gap="xs">
        <Text variant="label">Time per pick</Text>
        <Segmented<string>
          block
          options={PICK_SECONDS.map((s) => ({ value: String(s), label: pickClockLabel(s) }))}
          value={String(league.settings.pickSeconds)}
          onChange={(v) => {
            if (!draftable && openDraft?.status === 'live') return toast('The draft is on. Change the clock after it.', 'error');
            actions.editLeague(league.id, { pickSeconds: Number(v) });
            toast(`${pickClockLabel(Number(v))} a pick`);
          }}
          accessibilityLabel="Time per pick"
        />
      </Stack>
      {!draftable ? (
        <Text variant="small" color="textMuted">
          {openDraft?.status === 'live'
            ? 'The draft is on now.'
            : openDraft?.status === 'complete'
              ? `The ${seasonLabel(openDraft.season)} draft is done. You can set the next one in ${redraftMonth(nextSeasonOf(openDraft.season))}.`
              : `Drafts happen in ${redraftMonth(nextDraftSeason(phase))}. You can set the date once ${redraftMonth(nextDraftSeason(phase))} starts.`}
        </Text>
      ) : (
        <Stack gap="md">
          <Text variant="small" color="textMuted">
            {saved !== undefined
              ? `Starts ${localMoment(new Date(saved))}, in ${countdown(saved - now.getTime())}.`
              : 'No start time yet, so the draft room is open now and anyone can start it.'}
          </Text>
          {savedProblem ? (
            <Text variant="small" color="loss">
              {savedProblem}
            </Text>
          ) : null}
          <Stack gap="xs">
            <Text variant="label">Day</Text>
            <Row gap="xs" wrap>
              {days.map((d) => {
                const date = new Date(d);
                return (
                  <Chip
                    key={d}
                    label={`${DAYS[date.getDay()]} ${date.getDate()}`}
                    selected={day === d}
                    onPress={() => {
                      setDay(d);
                      setError(undefined);
                    }}
                  />
                );
              })}
            </Row>
          </Stack>
          <Row justify="between" align="center">
            <Text variant="label">Start time</Text>
            <Stepper
              value={minutes}
              onChange={(m) => {
                setMinutes(m);
                setError(undefined);
              }}
              min={0}
              max={24 * 60 - TIME_STEP}
              step={TIME_STEP}
              format={clockTime}
              wide
              accessibilityLabel="Draft start time"
            />
          </Row>
          {error ? (
            <Text variant="small" color="loss">
              {error}
            </Text>
          ) : null}
          <Row gap="sm" wrap>
            <Button variant="secondary" size="sm" label="Save draft time" disabled={!changed || at === undefined} onPress={save} />
            {saved !== undefined ? (
              <Button
                variant="quiet"
                size="sm"
                label="Clear start time"
                onPress={() => {
                  actions.editLeague(league.id, { draftAt: null });
                  setDay(undefined);
                  toast('Draft start time cleared');
                }}
              />
            ) : null}
          </Row>
        </Stack>
      )}
    </Card>
  );
}

function ScoringCard({ view }: { view: LeagueView }) {
  const { league } = view;
  return (
    <Stack gap="sm">
      <ScoringSummary scoring={league.settings.scoring} title="Scoring" league />
      <Row>
        <Button variant="secondary" size="sm" icon="settings" label="Edit scoring" onPress={() => router.push(`/league/${league.id}/scoring`)} />
      </Row>
    </Stack>
  );
}
