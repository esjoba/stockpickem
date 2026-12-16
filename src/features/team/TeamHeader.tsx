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
  const [editing, setEditing] = useState(false);
  return (
    <Card onPress={editing ? undefined : onPress} accessibilityLabel={editing ? undefined : accessibilityLabel}>
      <Row gap="md">
        <Avatar initials={initials} color={color} size="lg" ring />
        {editing && onRename ? (
          <Stack flex shrink>
            <RenameField name={name} onRename={onRename} onDone={() => setEditing(false)} />
          </Stack>
        ) : (
          <>
            <Stack flex shrink gap="xxs">
              <Row gap="xs">
                <Stack shrink>
                  <Text variant="title" numberOfLines={1}>
                    {name}
                  </Text>
                </Stack>
                {onRename ? <IconButton icon="edit" accessibilityLabel="Rename your team" onPress={() => setEditing(true)} /> : null}
              </Row>
              <Text variant="small" color="textMuted">
                {subtitle}
              </Text>
            </Stack>
            {right}
          </>
        )}
      </Row>
    </Card>
  );
}

/** A team name being changed: the field, with save and cancel. Checks the name before saving. */
export function RenameField({ name, onRename, onDone }: { name: string; onRename: (name: string) => void; onDone: () => void }) {
  const [draft, setDraft] = useState(name);
  const [error, setError] = useState<string | undefined>();
  const save = () => {
    const problem = teamNameProblem(draft);
    if (problem) return setError(problem);
    if (draft.trim() !== name) {
      onRename(draft.trim());
      toast(`Renamed to ${draft.trim()}`, 'success');
    }
    onDone();
  };
  return (
    <Row gap="sm" align="start">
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
      <Row gap="xs">
        <IconButton icon="check" variant="secondary" color="accentText" accessibilityLabel="Save the name" onPress={save} />
        <IconButton icon="x" accessibilityLabel="Keep the old name" onPress={onDone} />
      </Row>
    </Row>
  );
}
