import { useState, type ReactNode } from 'react';

import { Avatar, Card, IconButton, Row, Stack, Text, TextField, toast, type AvatarProps } from '@/design';
import { teamNameProblem } from '@/auth/types';

export interface TeamHeaderProps {
  name: string;
  initials: string;
  color: AvatarProps['color'];
  /** Where the team stands, under its name. */
  subtitle: string;
  /** Saves a new name. Without it the name can't be changed. */
  onRename?: (name: string) => void;
  /** At the right end, such as season points. */
  right?: ReactNode;
  /** Opens more about the team, such as the leaderboard. Off while renaming. */
  onPress?: () => void;
  accessibilityLabel?: string;
}

/** The user's own team at the top of the Team tab: avatar, name with a pencil to rename it, and where it stands. */
export function TeamHeader({ name, initials, color, subtitle, onRename, right, onPress, accessibilityLabel }: TeamHeaderProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>();
  const editing = draft !== null;

  const save = () => {
    if (draft === null || !onRename) return;
    const problem = teamNameProblem(draft);
    if (problem) return setError(problem);
    if (draft.trim() !== name) {
      onRename(draft.trim());
      toast(`Renamed to ${draft.trim()}`, 'success');
    }
    setDraft(null);
  };
  const cancel = () => {
    setDraft(null);
    setError(undefined);
  };

  return (
    <Card onPress={editing ? undefined : onPress} accessibilityLabel={editing ? undefined : accessibilityLabel}>
      <Row gap="md">
        <Avatar initials={initials} color={color} size="lg" ring />
        {editing ? (
          <Stack flex shrink>
            <TextField
              kind="name"
              value={draft}
              onChangeText={(v) => {
                setDraft(v);
                setError(undefined);
              }}
              accessibilityLabel="Team name"
              placeholder="Team name"
              error={error}
              onSubmit={save}
              returnKeyType="done"
              autoFocus
            />
          </Stack>
        ) : (
          <Stack flex shrink gap="xxs">
            <Row gap="xs">
              <Stack shrink>
                <Text variant="title" numberOfLines={1}>
                  {name}
                </Text>
              </Stack>
              {onRename ? <IconButton icon="edit" accessibilityLabel="Rename your team" onPress={() => setDraft(name)} /> : null}
            </Row>
            <Text variant="small" color="textMuted">
              {subtitle}
            </Text>
          </Stack>
        )}
        {editing ? (
          <Row gap="xs">
            <IconButton icon="check" variant="secondary" color="accentText" accessibilityLabel="Save the name" onPress={save} />
            <IconButton icon="x" accessibilityLabel="Keep the old name" onPress={cancel} />
          </Row>
        ) : (
          right
        )}
      </Row>
    </Card>
  );
}
