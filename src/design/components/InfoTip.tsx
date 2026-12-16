import { useRef, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { colors } from '../theme';
import { layout, motion, radius, space, type TypeVariant } from '../tokens';
import { Icon } from './Icon';
import { Row, Stack } from './Stack';
import { Text } from './Text';

export interface InfoButtonProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** What the button explains, for screen readers: "About Beat S&P". */
  accessibilityLabel: string;
}

/**
 * A small (i) that opens an explanation. On the web, hovering shows it and a
 * click keeps it open until the next click; on phones a tap toggles it.
 * The explanation itself is an `InfoNote`, placed where it has room.
 */
export function InfoButton({ open, onOpenChange, accessibilityLabel }: InfoButtonProps) {
  const pinned = useRef(false);
  return (
    <Pressable
      onPress={() => {
        // A hover already opened it: the click keeps it open.
        const next = pinned.current ? false : true;
        pinned.current = next;
        onOpenChange(next);
      }}
      onHoverIn={() => onOpenChange(true)}
      onHoverOut={() => {
        if (!pinned.current) onOpenChange(false);
      }}
      hitSlop={space.sm}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ expanded: open }}
      style={({ pressed }) => ({ opacity: pressed ? motion.pressedOpacity : 1 })}
    >
      <Icon name="info" size="sm" color={open ? 'accentText' : 'textFaint'} />
    </Pressable>
  );
}

/** The explanation an `InfoButton` opens. */
export function InfoNote({ children }: { children: ReactNode }) {
  return (
    <View style={{ backgroundColor: colors.sunken, borderRadius: radius.md, padding: space.md, gap: space.xs, borderWidth: layout.border, borderColor: colors.line }}>
      {typeof children === 'string' ? (
        <Text variant="small" color="textMuted">
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}

export interface SectionHeaderProps {
  title: string;
  /** The explanation behind the (i) next to the title. A string reads as one paragraph. */
  info?: ReactNode;
  /** For screen readers: "About the lineup". Defaults to "About <title>". */
  infoLabel?: string;
  /** Sits at the right end of the row, such as a status or a column head. */
  right?: ReactNode;
  variant?: Extract<TypeVariant, 'title' | 'heading' | 'label'>;
}

/**
 * A heading with its explanation folded behind an (i), so screens lead with
 * content rather than paragraphs of how-to.
 */
export function SectionHeader({ title, info, infoLabel, right, variant = 'heading' }: SectionHeaderProps) {
  const [open, setOpen] = useState(false);
  return (
    <Stack gap="xs">
      <Row gap="sm">
        <Row gap="xs" flex shrink>
          <Text variant={variant} numberOfLines={1}>
            {title}
          </Text>
          {info ? <InfoButton open={open} onOpenChange={setOpen} accessibilityLabel={infoLabel ?? `About ${title}`} /> : null}
        </Row>
        {right}
      </Row>
      {info && open ? <InfoNote>{info}</InfoNote> : null}
    </Stack>
  );
}
