import { Modal, Pressable, View } from 'react-native';

import { colors } from '../theme';
import { elevation, layout, radius, space } from '../tokens';
import { Button } from './Button';
import { Text } from './Text';

export interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message: string;
  /** The label of the button that goes ahead, such as "Sign out". */
  confirmLabel: string;
  /** Marks an action that loses data, such as resetting a league. */
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Asks before an action that is hard to undo. */
export function ConfirmDialog({ visible, title, message, confirmLabel, destructive, onConfirm, onCancel }: ConfirmDialogProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable
        onPress={onCancel}
        accessibilityLabel="Close"
        style={{ flex: 1, backgroundColor: colors.scrim, alignItems: 'center', justifyContent: 'center', padding: layout.gutter }}
      >
        <Pressable
          onPress={() => undefined}
          accessibilityRole="none"
          aria-modal
          role="dialog"
          style={{
            width: '100%',
            maxWidth: layout.dialogWidth,
            backgroundColor: colors.surface,
            borderRadius: radius.lg,
            padding: space.xl,
            gap: space.md,
            ...elevation.float,
          }}
        >
          <Text variant="title" role="heading">
            {title}
          </Text>
          <Text variant="body" color="textMuted">
            {message}
          </Text>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: space.sm, marginTop: space.sm }}>
            <Button label="Cancel" variant="secondary" onPress={onCancel} />
            <Button label={confirmLabel} danger={destructive} onPress={onConfirm} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
