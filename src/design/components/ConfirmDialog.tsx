import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';

import { colors } from '../theme';
import { elevation, layout, radius, space } from '../tokens';
import { Button } from './Button';
import { Text } from './Text';

export interface DialogProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  /** The body. It scrolls when it is taller than the window allows. */
  children: ReactNode;
  /** Buttons along the bottom, right-aligned. */
  actions?: ReactNode;
  /** Room for a list, such as stocks to pick from. */
  wide?: boolean;
}

/** A window over the page, closed by its own buttons or a tap outside it. */
export function Dialog({ visible, title, onClose, children, actions, wide }: DialogProps) {
  const { height } = useWindowDimensions();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        onPress={onClose}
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
            maxWidth: wide ? layout.wideDialogWidth : layout.dialogWidth,
            maxHeight: height * layout.dialogMaxHeight,
            backgroundColor: colors.surface,
            borderRadius: radius.lg,
            paddingVertical: space.xl,
            gap: space.md,
            ...elevation.float,
          }}
        >
          <View style={{ paddingHorizontal: space.xl }}>
            <Text variant="title" role="heading">
              {title}
            </Text>
          </View>
          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ paddingHorizontal: space.xl, gap: space.md }}>
            {children}
          </ScrollView>
          {actions ? (
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm, paddingHorizontal: space.xl }}>
              {actions}
            </View>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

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
    <Dialog
      visible={visible}
      title={title}
      onClose={onCancel}
      actions={
        <>
          <Button label="Cancel" variant="secondary" onPress={onCancel} />
          <Button label={confirmLabel} danger={destructive} onPress={onConfirm} />
        </>
      }
    >
      <Text variant="body" color="textMuted">
        {message}
      </Text>
    </Dialog>
  );
}
