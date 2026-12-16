import { createContext, useContext, useMemo, useRef, type ReactNode } from 'react';
import { ScrollView, View, type ScrollViewInstance } from 'react-native';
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

/** The scrolling area of the screen a view is in, for dragging past its edges. */
export interface ScreenScroll {
  /** How far the screen is scrolled down. */
  offset: () => number;
  /** Scrolls by `dy` without animating. */
  scrollBy: (dy: number) => void;
}

const ScrollContext = createContext<ScreenScroll | null>(null);

/** How much of the window a see-through nav bar covers, at the top or the bottom. */
export interface NavInset {
  top: number;
  bottom: number;
}

const NavInsetContext = createContext<NavInset>({ top: 0, bottom: 0 });

/** Screens under it leave room for a nav bar that floats over them, and scroll beneath it. */
export const NavInsetProvider = NavInsetContext.Provider;

/** The screen's scrolling area, or null on a screen that doesn't scroll. */
export function useScreenScroll(): ScreenScroll | null {
  return useContext(ScrollContext);
}

export function Screen({ children, scroll = true, header, footer, underHeader, wide }: ScreenProps) {
  const ref = useRef<ScrollViewInstance>(null);
  const offset = useRef(0);
  const scroller = useMemo<ScreenScroll>(
    () => ({
      offset: () => offset.current,
      scrollBy: (dy) => ref.current?.scrollTo({ y: Math.max(0, offset.current + dy), animated: false }),
    }),
    [],
  );
  const nav = useContext(NavInsetContext);
  // Content scrolls under the bar; anything pinned (a header, a list that scrolls itself) starts below it.
  const pinnedTop = !!header || !scroll;
  return (
    <SafeAreaView
      edges={underHeader || nav.top > 0 ? ['left', 'right'] : ['top', 'left', 'right']}
      style={{
        flex: 1,
        backgroundColor: colors.background,
        paddingTop: pinnedTop ? nav.top : 0,
        paddingBottom: !scroll || footer ? nav.bottom : 0,
      }}
    >
      {header ? (
        <View style={{ backgroundColor: colors.surface, borderBottomWidth: layout.border, borderBottomColor: colors.line }}>
          <Column>{header}</Column>
        </View>
      ) : null}
      {scroll ? (
        <ScrollView
          ref={ref}
          onScroll={(e) => (offset.current = e.nativeEvent.contentOffset.y)}
          scrollEventThrottle={16}
          contentContainerStyle={{
            paddingTop: space.lg + (pinnedTop ? 0 : nav.top),
            paddingBottom: space.xxxl + (footer ? 0 : nav.bottom),
          }}
          scrollIndicatorInsets={{ top: pinnedTop ? 0 : nav.top, bottom: footer ? 0 : nav.bottom }}
          keyboardShouldPersistTaps="handled"
        >
          <ScrollContext.Provider value={scroller}>
            <Column wide={wide}>{children}</Column>
          </ScrollContext.Provider>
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
