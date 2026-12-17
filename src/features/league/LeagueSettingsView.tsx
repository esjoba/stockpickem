import { router } from 'expo-router';

import { Badge, Button, Card, Divider, KeyValue, Row, Stack, Text, localMoment } from '@/design';
import { TRADE_EXPIRY_LABELS } from '@/domain/rules';
import { canInvite, draftStartsAt, formatLine, isAdmin, playoffLine } from '@/game/league';
import type { LeagueView } from '@/game/useLeague';
import { ScoringSummary } from '@/features/ScoringSummary';

import { InviteCard } from './admin/LeagueAdminView';
import { TeamChip } from './TeamChip';

/** What every member can see about the league: its rules, scoring and teams, a way to invite friends, and the admin's way into league settings. */
export function LeagueSettingsView({ view }: { view: LeagueView }) {
  const { league } = view;
  const s = league.settings;
  const admin = isAdmin(league);
  const draftAt = draftStartsAt(league);

  return (
    <Stack gap="xl">
      {admin ? (
        <Card gap="sm">
          <Text variant="heading">You run this league</Text>
          <Text variant="small" color="textMuted">
            Rename it, invite and remove teams, set the draft time, change scoring and share admin rights.
          </Text>
          <Row>
            <Button variant="secondary" icon="settings" label="League settings" onPress={() => router.push(`/league/${league.id}/settings`)} />
          </Row>
        </Card>
      ) : canInvite(league) ? (
        <InviteCard view={view} />
      ) : (
        <Card tone="sunken" gap="xs">
          <Text variant="heading">Invite friends</Text>
          <Text variant="small" color="textMuted">
            {`Only admins invite people to ${league.name}. Ask one of them to send your friend an invite.`}
          </Text>
        </Card>
      )}

      <Stack gap="xs">
        <Text variant="heading">League</Text>
        <Card padding="md" gap="none">
          <KeyValue label="Teams" value={`${s.teamCount}`} />
          <Divider />
          <KeyValue label="Stocks per team" value={`${s.rosterSize}, ${s.starters} starting`} />
          <Divider />
          <KeyValue label="Draft" value={draftAt === undefined ? 'Time not set' : localMoment(new Date(draftAt))} />
          <Divider />
          <KeyValue label="Time per pick" value={`${s.pickSeconds} seconds`} />
          <Divider />
          <KeyValue label="Playoffs" value={`Top ${s.playoffTeams}`} />
          <Divider />
          <KeyValue label="Trade offers stand" value={TRADE_EXPIRY_LABELS[s.tradeExpiry ?? 'lock']} />
        </Card>
        <Text variant="caption" color="textMuted">
          {`${formatLine(s.format ?? 'fullYear')} ${playoffLine(s.playoffTeams)} Sector spots are sized by each sector's share of the index.`}
        </Text>
      </Stack>

      <ScoringSummary scoring={s.scoring} league />

      <Stack gap="xs">
        <Text variant="heading">Teams</Text>
        <Card padding="md" gap="none">
          {league.teams.map((t, i) => (
            <Stack key={t.id}>
              {i > 0 ? <Divider /> : null}
              <Row paddingY="sm" gap="sm" justify="between">
                <TeamChip team={t} size="sm" detail={t.isUser ? 'You' : t.manager} />
                {league.adminTeamIds.includes(t.id) ? <Badge label="ADMIN" tone="neutral" /> : null}
              </Row>
            </Stack>
          ))}
        </Card>
      </Stack>
    </Stack>
  );
}
