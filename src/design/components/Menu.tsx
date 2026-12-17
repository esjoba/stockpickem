import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Modal, Pressable, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../theme';
import { elevation, layout, motion, radius, space } from '../tokens';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export interface MenuItem {
  key: string;
  label: string;
  detail?: string;
  leading?: ReactNode;
}

export interface MenuProps {
  /** What the closed menu shows: usually the current choice. */
  trigger: ReactNode;
  items: readonly MenuItem[];
  value?: string;
  onSelect: (key: string) => void;
  /** Extra rows at the bottom, under a line, such as "Create a new team" or "Settings". */
  footer?: MenuItem | readonly MenuItem[];
  onFooter?: (key: string) => void;
  accessibilityLabel: string;
  /** The icon after the trigger. A chevron by default. */
  indicator?: IconName;
}

/** A dropdown for switching between a few things. It opens upward from a trigger low on the screen. */
export function Menu({ trigger, items, value, onSelect, footer, onFooter, accessibilityLabel, indicator = 'chevronDown' }: MenuProps) {
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<{ x: number; top: number; bottom: number } | null>(null);
  const window = useWindowDimensions();
  const triggerRef = useRef<ComponentRef<typeof View>>(null);
  const insets = useSafeAreaInsets();
  // Open under the trigger, wherever the page column puts it.
  const show = () => {
    const node = triggerRef.current;
    if (!node) return setOpen(true);
    node.measureInWindow((x, y, _w, h) => {
      setAnchor({ x, top: y, bottom: y + h });
      setOpen(true);
    });
  };
  const footers: readonly MenuItem[] = footer ? ('key' in footer ? [footer as MenuItem] : footer) : [];
  const choose = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };
  const row = (item: MenuItem, selected: boolean, onPress: () => void) => (
    <Pressable
      key={item.key}
      onPress={onPress}
      accessibilityRole="menuitem"
      accessibilityState={{ selected }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        padding: space.md,
        minHeight: layout.hitTarget,
        borderRadius: radius.md,
        backgroundColor: selected ? colors.accentWash : 'transparent',
        opacity: pressed ? motion.pressedOpacity : 1,
      })}
    >
      {item.leading}
      <View style={{ flex: 1 }}>
        <Text variant="label" numberOfLines={1}>
          {item.label}
        </Text>
        {item.detail ? (
          <Text variant="caption" color="textMuted" numberOfLines={1}>
            {item.detail}
          </Text>
        ) : null}
      </View>
      {selected ? <Icon name="check" color="accentText" /> : null}
    </Pressable>
  );

  return (
    <>
      <Pressable
        ref={triggerRef}
        onPress={show}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space.xs, opacity: pressed ? motion.pressedOpacity : 1 })}
      >
        {trigger}
        <Icon name={indicator} size="sm" color="textMuted" />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: colors.scrim }} onPress={() => setOpen(false)} accessibilityLabel="Close menu">
          <View
            onStartShouldSetResponder={() => true}
            style={{
              position: 'absolute',
              ...(anchor && anchor.top > window.height / 2
                ? { bottom: window.height - anchor.top + space.xs }
                : { top: anchor ? anchor.bottom + space.xs : insets.top + space.sm }),
              left: anchor ? Math.max(space.sm, anchor.x - space.sm) : space.lg,
              width: layout.menuWidth,
              maxWidth: '90%',
              backgroundColor: colors.surface,
              borderRadius: radius.lg,
              padding: space.xs,
              gap: space.xxs,
              ...elevation.float,
            }}
          >
            {items.map((item) => row(item, item.key === value, choose(() => onSelect(item.key))))}
            {footers.length && onFooter ? (
              <>
                {items.length ? <View style={{ height: layout.border, backgroundColor: colors.line, marginVertical: space.xs }} /> : null}
                {footers.map((item) => row(item, false, choose(() => onFooter(item.key))))}
              </>
            ) : null}
          </View>
        </Pressable>
      </Modal>
    </>
  );
}
