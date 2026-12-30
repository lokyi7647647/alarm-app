import * as Haptics from 'expo-haptics';
import { useState, type PropsWithChildren, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { SheetColors } from '@/lib/theme';

const HANDLE_HEIGHT = 30;
/** How often the Earth hears about the sheet moving, in steps along the way. */
const PROGRESS_STEPS = 60;

function tap() {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/**
 * The position of a sheet that is either up or pulled down, and the drag that moves it.
 * `travel` is how far it moves. `onProgress` gets 0 when it is up and 1 when it is down.
 */
export function usePullSheet(travel: number, onProgress: (pulled: number) => void) {
  const [pulledDown, setPulledDown] = useState(false);
  const pulled = useSharedValue(0);
  const dragStart = useSharedValue(0);
  /** A short flick can end on the handle, which must not count as a tap too. */
  const dragged = useSharedValue(false);

  function settle(down: boolean, velocity: number) {
    'worklet';
    pulled.set(
      withSpring(down ? 1 : 0, {
        duration: 300,
        dampingRatio: 1,
        velocity,
        overshootClamping: true,
      })
    );
  }

  const pan = usePanGesture({
    activeOffsetY: [-8, 8],
    onActivate: () => {
      'worklet';
      dragStart.set(pulled.get());
      dragged.set(true);
    },
    onUpdate: (event) => {
      'worklet';
      pulled.set(Math.max(0, Math.min(1, dragStart.get() + event.translationY / travel)));
    },
    onDeactivate: (event) => {
      'worklet';
      // A quick flick is enough, however short.
      const flick = Math.abs(event.velocityY) > 300;
      const down = flick ? event.velocityY > 0 : pulled.get() > 0.4;
      settle(down, event.velocityY / travel);
      scheduleOnRN(setPulledDown, down);
      scheduleOnRN(tap);
    },
  });

  useAnimatedReaction(
    () => Math.round(pulled.get() * PROGRESS_STEPS) / PROGRESS_STEPS,
    (now, before) => {
      if (before !== null && now !== before) scheduleOnRN(onProgress, now);
    }
  );

  function moveTo(down: boolean) {
    setPulledDown(down);
    settle(down, 0);
  }

  const handlePress = {
    onPressIn: () => dragged.set(false),
    onPress: () => {
      if (!dragged.get()) moveTo(!pulledDown);
    },
  };

  return { pulledDown, pulled, pan, moveTo, handlePress };
}

type Props = PropsWithChildren<{
  sheet: ReturnType<typeof usePullSheet>;
  height: number;
  peekHeight: number;
  bottomInset: number;
  colors: SheetColors;
  /** Shown on the part that stays when the sheet is down. */
  summary: ReactNode;
  summaryLabel: string;
}>;

/** A sheet with a scrolling list. Pull it down to see the Earth, with only a summary left. */
export function PullSheet({
  sheet,
  height,
  peekHeight,
  bottomInset,
  colors,
  summary,
  summaryLabel,
  children,
}: Props) {
  const { pulled, pan, pulledDown, handlePress } = sheet;
  const travel = height - peekHeight;
  const [atEnd, setAtEnd] = useState(false);

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: pulled.get() * travel }],
  }));
  const listStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - pulled.get() * 1.8),
  }));
  const summaryStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, pulled.get() * 2 - 1),
  }));

  return (
    <Animated.View style={[styles.sheet, { height, backgroundColor: colors.under }, sheetStyle]}>
      <Animated.View
        aria-hidden={pulledDown}
        pointerEvents={pulledDown ? 'none' : 'auto'}
        style={[styles.list, listStyle]}>
        <ScrollView
          automaticallyAdjustKeyboardInsets
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={64}
          onScroll={({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }) =>
            setAtEnd(contentSize.height - layoutMeasurement.height - contentOffset.y < 8)
          }
          contentContainerStyle={[styles.content, { paddingBottom: Math.max(16, bottomInset) }]}>
          {children}
        </ScrollView>
        {atEnd ? null : (
          <View
            pointerEvents="none"
            style={[
              styles.fade,
              {
                height: 28 + bottomInset,
                backgroundImage: `linear-gradient(to bottom, ${colors.under}00, ${colors.under})`,
              },
            ]}
          />
        )}
      </Animated.View>

      <GestureDetector gesture={pan}>
        <View style={[styles.grip, pulledDown && { height: peekHeight }]}>
          <Pressable
            accessibilityRole="button"
            aria-expanded={!pulledDown}
            accessibilityLabel={
              pulledDown
                ? `${summaryLabel}. Pull up to change the alarm`
                : 'Pull down to see the whole Earth'
            }
            {...handlePress}
            style={StyleSheet.absoluteFill}>
            <View style={[styles.handle, { backgroundColor: colors.inkMuted }]} />
            <Animated.View pointerEvents="none" style={[styles.summary, summaryStyle]}>
              {summary}
            </Animated.View>
          </Pressable>
        </View>
      </GestureDetector>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderCurve: 'continuous',
    boxShadow: '0 -12px 40px rgba(5, 25, 50, 0.22)',
    transitionProperty: 'backgroundColor',
    transitionDuration: 300,
  },
  list: { flex: 1, marginTop: HANDLE_HEIGHT },
  content: { gap: 8, paddingHorizontal: 14 },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  // A little taller than it looks, so it is easy to grab.
  grip: { position: 'absolute', left: 0, right: 0, top: 0, height: HANDLE_HEIGHT + 6 },
  handle: {
    alignSelf: 'center',
    width: 46,
    height: 5,
    marginTop: 12,
    borderRadius: 3,
    opacity: 0.5,
  },
  summary: { position: 'absolute', left: 20, right: 20, top: 28 },
});
