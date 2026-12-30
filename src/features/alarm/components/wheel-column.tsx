import * as Haptics from 'expo-haptics';
import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import type { SheetColors } from '@/lib/theme';

export const WHEEL_ROW = 42;
/** One row above and one below the chosen row. */
export const WHEEL_ROWS = 3;

/** A looping wheel has at least this many rows on each side, so a fast flick doesn't hit the end. */
const LOOP_MARGIN = 60;
const IDLE_MS = 200;
const AUTO_SCROLL_MS = 1000;

/** Where the finger is on the screen. On web only the touch list has it. */
function getTouch({ nativeEvent }: GestureResponderEvent) {
  const { pageX, pageY } = nativeEvent.changedTouches[0] ?? nativeEvent;
  return { pageX, pageY };
}

type Props = {
  /** Read out by VoiceOver, such as "Hour". */
  label: string;
  rows: string[];
  index: number;
  onChange: (index: number) => void;
  /** Goes round and round, like the minutes on an iPhone. */
  loop?: boolean;
  small?: boolean;
  colors: SheetColors;
};

export function WheelColumn({ label, rows, index, onChange, loop, small, colors }: Props) {
  const reducedMotion = useReducedMotion();
  const count = rows.length;
  // A looping wheel repeats its rows and always comes to rest in the middle copy.
  const copiesPerSide = loop ? Math.ceil(LOOP_MARGIN / count) : 0;
  const allRows = Array.from({ length: copiesPerSide * 2 + 1 }, () => rows).flat();
  const home = copiesPerSide * count;

  const box = useRef<ComponentRef<typeof View>>(null);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const [startOffset] = useState(() => ({ x: 0, y: (home + index) * WHEEL_ROW }));
  const wheel = useRef({
    row: home + index,
    y: startOffset.y,
    /** The row the wheel is moving to by itself, or null while a finger moves it. */
    autoRow: null as number | null,
    touching: false,
    busy: false,
    touchStart: { x: 0, y: 0, offset: 0, time: 0 },
  });
  const idleTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const autoTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  function scrollToRow(row: number, animated: boolean) {
    const state = wheel.current;
    state.row = row;
    state.autoRow = row;
    scroller.current?.scrollTo({ y: row * WHEEL_ROW, animated: animated && !reducedMotion });
    clearTimeout(autoTimer.current);
    autoTimer.current = setTimeout(() => {
      state.autoRow = null;
    }, AUTO_SCROLL_MS);
  }

  function handleScroll({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) {
    const state = wheel.current;
    state.y = nativeEvent.contentOffset.y;
    if (state.autoRow !== null) {
      if (Math.abs(state.y - state.autoRow * WHEEL_ROW) < 1) state.autoRow = null;
      return;
    }
    state.busy = true;
    waitForRest();
    const row = Math.max(0, Math.min(allRows.length - 1, Math.round(state.y / WHEEL_ROW)));
    if (row === state.row) return;
    state.row = row;
    Haptics.selectionAsync().catch(() => {});
    onChange(row % count);
  }

  function waitForRest() {
    clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => {
      const state = wheel.current;
      if (state.touching) return waitForRest();
      state.busy = false;
      const middle = home + (state.row % count);
      const offCenter = Math.abs(state.y - state.row * WHEEL_ROW) > 1;
      if (offCenter) scrollToRow(state.row, true);
      else if (loop && state.row !== middle) scrollToRow(middle, false);
    }, IDLE_MS);
  }

  /** Tapping the row above or below chooses it. */
  function handleTap(event: GestureResponderEvent) {
    const state = wheel.current;
    state.touching = false;
    const { x, y, offset, time } = state.touchStart;
    const { pageX, pageY } = getTouch(event);
    const moved = Math.hypot(pageX - x, pageY - y) > 6 || Math.abs(state.y - offset) > 4;
    if (moved || Date.now() - time > 350) return;
    box.current?.measureInWindow((_x, top) => {
      const step = Math.floor((pageY - top) / WHEEL_ROW) - 1;
      const row = state.row + step;
      if (step === 0 || row < 0 || row >= allRows.length) return;
      scrollToRow(row, true);
      onChange(row % count);
    });
  }

  function step(by: number) {
    const next = index + by;
    if (loop) onChange((next + count) % count);
    else if (next >= 0 && next < count) onChange(next);
  }

  // Follows changes made elsewhere, such as AM/PM moving the hour.
  const follow = () => {
    const state = wheel.current;
    if (!state.busy && state.row % count !== index) scrollToRow(home + index, true);
  };
  const followRef = useRef(follow);
  useLayoutEffect(() => {
    followRef.current = follow;
  });
  useEffect(() => followRef.current(), [index]);
  useEffect(
    () => () => {
      clearTimeout(idleTimer.current);
      clearTimeout(autoTimer.current);
    },
    []
  );

  return (
    <View
      ref={box}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      aria-valuetext={rows[index]}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }) =>
        step(nativeEvent.actionName === 'increment' ? 1 : -1)
      }
      style={styles.column}>
      <ScrollView
        ref={scroller}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        snapToInterval={WHEEL_ROW}
        decelerationRate="normal"
        contentOffset={startOffset}
        contentContainerStyle={styles.rows}
        scrollEventThrottle={16}
        // Not every platform starts at `contentOffset`.
        onLayout={() => scrollToRow(wheel.current.row, false)}
        onScroll={handleScroll}
        onScrollBeginDrag={() => {
          wheel.current.autoRow = null;
        }}
        onTouchStart={(event) => {
          const { pageX, pageY } = getTouch(event);
          wheel.current.touching = true;
          wheel.current.touchStart = {
            x: pageX,
            y: pageY,
            offset: wheel.current.y,
            time: Date.now(),
          };
        }}
        onTouchEnd={handleTap}
        onTouchCancel={() => {
          wheel.current.touching = false;
        }}>
        {allRows.map((text, row) => (
          <Text
            key={row}
            maxFontSizeMultiplier={1}
            style={[styles.row, small && styles.rowSmall, { color: colors.ink }]}>
            {text}
          </Text>
        ))}
      </ScrollView>
      <View pointerEvents="none" style={[styles.dim, { top: 0, backgroundColor: colors.card }]} />
      <View
        pointerEvents="none"
        style={[styles.dim, { bottom: 0, backgroundColor: colors.card }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  column: { width: 76, height: WHEEL_ROW * WHEEL_ROWS },
  rows: { paddingVertical: (WHEEL_ROW * (WHEEL_ROWS - 1)) / 2 },
  row: {
    height: WHEEL_ROW,
    lineHeight: WHEEL_ROW,
    fontSize: 30,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  rowSmall: { fontSize: 23 },
  dim: { position: 'absolute', left: 0, right: 0, height: WHEEL_ROW, opacity: 0.45 },
});
