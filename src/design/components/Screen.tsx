import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors } from '../theme';
import { layout, space } from '../tokens';

export interface ScreenProps {
  children: ReactNode;
  /** Scrolls by default. Turn off for screens that manage their own lists. */
  scroll?: boolean;
  /** Content pinned above the scrolling area, such as a header and tabs. */
  header?: ReactNode;
  /** Content pinned at the bottom, such as a primary action. */
  footer?: ReactNode;
  /** Leave out the top safe-area inset, when a navigator header already covers it. */
  underHeader?: boolean;
  /** A wider column, for screens laid out side by side on a large display. */
  wide?: boolean;
}

function Column({ children, fill, flush, wide }: { children: ReactNode; fill?: boolean; flush?: boolean; wide?: boolean }) {
  return (
    <View
      style={{
        width: '100%',
        maxWidth: wide ? layout.maxWideWidth : layout.maxContentWidth,
        alignSelf: 'center',
        paddingHorizontal: flush ? 0 : layout.gutter,
        flex: fill ? 1 : undefined,
      }}
    >
      {children}
    </View>
  );
}

export function Screen({ children, scroll = true, header, footer, underHeader, wide }: ScreenProps) {
  return (
    <SafeAreaView
      edges={underHeader ? ['left', 'right'] : ['top', 'left', 'right']}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      {header ? (
        <View style={{ backgroundColor: colors.surface, borderBottomWidth: layout.border, borderBottomColor: colors.line }}>
          <Column>{header}</Column>
        </View>
      ) : null}
      {scroll ? (
        <ScrollView contentContainerStyle={{ paddingVertical: space.lg, paddingBottom: space.xxxl }} keyboardShouldPersistTaps="handled">
          <Column wide={wide}>{children}</Column>
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>{children}</View>
      )}
      {footer ? (
        <View style={{ backgroundColor: colors.surface, borderTopWidth: layout.border, borderTopColor: colors.line, paddingVertical: space.md }}>
          <Column>{footer}</Column>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

/**
 * The same centred column, for screens that build their own scrolling.
 * `fill` takes the remaining height; `flush` drops the side margin.
 */
export function PageColumn({ children, fill, flush }: { children: ReactNode; fill?: boolean; flush?: boolean }) {
  return (
    <Column fill={fill} flush={flush}>
      {children}
    </Column>
  );
}
