import { Avatar, Row, Stack, Text } from '@/design';
import type { Team } from '@/game/league';

/** Avatar, team name and a small line beneath, such as the record. */
export function TeamChip({ team, detail, size = 'md', align = 'left' }: { team: Team; detail?: string; size?: 'sm' | 'md' | 'lg'; align?: 'left' | 'right' }) {
  const text = (
    <Stack shrink gap="xxs" align={align === 'right' ? 'end' : 'start'}>
      <Text variant="label" numberOfLines={1} align={align}>
        {team.name}
      </Text>
      {detail ? (
        <Text variant="caption" color="textMuted" numberOfLines={1} align={align}>
          {detail}
        </Text>
      ) : null}
    </Stack>
  );
  const avatar = <Avatar initials={team.initials} color={team.color} size={size} ring={team.isUser} />;
  return (
    <Row gap="sm" shrink>
      {align === 'right' ? text : avatar}
      {align === 'right' ? avatar : text}
    </Row>
  );
}
