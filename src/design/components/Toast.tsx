import { useSyncExternalStore } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { haptic } from '../haptics';
import { colors } from '../theme';
import { elevation, layout, motion, radius, space } from '../tokens';
import { Icon } from './Icon';
import { Text } from './Text';

export type ToastTone = 'success' | 'info' | 'error';
interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

let items: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function dismiss(id: number) {
  items = items.filter((t) => t.id !== id);
  emit();
}

/** A short confirmation at the bottom of the screen, such as "Swap saved". */
export function toast(message: string, tone: ToastTone = 'success') {
  const id = nextId++;
  items = [...items.slice(-2), { id, message, tone }];
  emit();
  haptic(tone === 'error' ? 'warning' : 'success');
  setTimeout(() => dismiss(id), motion.toastMs);
}

function useToasts() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => items,
    () => items,
  );
}

function ToastRow({ item }: { item: ToastItem }) {
  const icon = item.tone === 'error' ? 'alert' : item.tone === 'info' ? 'info' : 'check';
  const iconColor = item.tone === 'error' ? colors.lossWash : item.tone === 'info' ? colors.onInverse : colors.gainWash;
  return (
    <Pressable
      onPress={() => dismiss(item.id)}
      accessibilityRole="alert"
      accessibilityLabel={item.message}
      accessibilityHint="Dismisses this message"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
        alignSelf: 'center',
        maxWidth: layout.authFormWidth,
        paddingVertical: space.sm,
        paddingHorizontal: space.lg,
        borderRadius: radius.full,
        backgroundColor: colors.inverse,
        ...elevation.card,
      }}
    >
      <Icon name={icon} size="sm" tint={iconColor} />
      <Text variant="label" color="onInverse">
        {item.message}
      </Text>
    </Pressable>
  );
}

/** Put once in the root layout. Shows what toast() sends. */
export function Toaster() {
  const list = useToasts();
  const insets = useSafeAreaInsets();
  if (list.length === 0) return null;
  return (
    <View
      pointerEvents="box-none"
      aria-live="polite"
      style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + layout.toastOffset, gap: space.sm, alignItems: 'center' }}
    >
      {list.map((t) => (
        <ToastRow key={t.id} item={t} />
      ))}
    </View>
  );
}
