import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  EARLIEST_HOUR,
  formatTime,
  getLockedRing,
  isAllowedTime,
  summarizeDays,
  WEEKDAYS,
  type Weekday,
} from '@/features/alarm/alarm-rules';
import type { AlarmSettings, SoundId } from '@/features/alarm/alarm-settings';
import { useAlarm } from '@/features/alarm/alarm-store';
import { DaysCard } from '@/features/alarm/components/days-card';
import { EarthBackground } from '@/features/alarm/components/earth-background';
import { PhotoTaskCard } from '@/features/alarm/components/photo-task-card';
import { PullSheet, usePullSheet } from '@/features/alarm/components/pull-sheet';
import { RemindersCard } from '@/features/alarm/components/reminders-card';
import { SheetCard } from '@/features/alarm/components/sheet-controls';
import { SoundCards } from '@/features/alarm/components/sound-cards';
import { TimeWheel } from '@/features/alarm/components/time-wheel';
import { Toast, useToast } from '@/features/alarm/components/toast';
import { describeDayPart, getSky } from '@/features/alarm/earth/day-sky';
import type { EarthSceneRef } from '@/features/alarm/earth/earth-scene';
import { getTaskInfo } from '@/features/alarm/photo-tasks';
import { useSoundPreview } from '@/features/alarm/sound-preview';
import { colors, sheetColors } from '@/lib/theme';
import { useIsClient } from '@/lib/use-is-client';

const BUTTON_HEIGHT = 44;
const MAX_SHEET_HEIGHT = 503;
/** Space kept for the Earth on short phones. */
const MIN_EARTH_SPACE = 178;
const SUMMARY_HEIGHT = 92;
const ZOOM_STEP = 1.35;

export default function AlarmTimeRoute() {
  // The layout needs the real screen size, which the server doesn't know.
  return useIsClient() ? <AlarmTimeScreen /> : null;
}

function AlarmTimeScreen() {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { times, settings: savedSettings, saveTime, saveSettings, removeTime } = useAlarm();
  const existing = times.find((t) => t.id === id);

  const [hour, setHour] = useState(existing?.hour ?? 7);
  const [minute, setMinute] = useState(existing?.minute ?? 0);
  // A new time starts with the days that have no alarm yet.
  const [days, setDays] = useState<Weekday[]>(
    () =>
      existing?.days ??
      WEEKDAYS.map(({ day }) => day).filter((day) => !times.some((t) => t.days.includes(day)))
  );
  const [settings, setSettings] = useState(savedSettings);
  const { playing, preview } = useSoundPreview();
  const { message, showToast } = useToast();

  const barTop = Math.max(insets.top, 14) + 4;
  const barBottom = barTop + BUTTON_HEIGHT;
  const sheetHeight = Math.min(MAX_SHEET_HEIGHT, height - barBottom - MIN_EARTH_SPACE);
  const peekHeight = SUMMARY_HEIGHT + Math.max(12, insets.bottom);
  const earth = useRef<EarthSceneRef>(null);
  const sheet = usePullSheet(sheetHeight - peekHeight, (pulled) =>
    earth.current?.setPulled?.(pulled)
  );
  const { pulledDown, moveTo } = sheet;

  const minuteOfDay = hour * 60 + minute;
  const sky = getSky(minuteOfDay);
  const palette = sky.night > 0.5 ? sheetColors.night : sheetColors.day;
  const onSky = sky.needsLightText ? '#FFFFFF' : colors.onBackground;
  const time = formatTime(hour, minute);

  const canSave = days.length > 0 && isAllowedTime(hour);
  const movedDays = WEEKDAYS.flatMap(({ day, name }) => {
    const owner = times.find((t) => t.id !== id && t.days.includes(day));
    return owner && days.includes(day)
      ? [`${name} moves here from ${formatTime(owner.hour, owner.minute)}.`]
      : [];
  });

  /** True, with an explanation, if this would change a ring that is under an hour away. */
  function blockedByLock(changedDays: Weekday[], changesEveryTime = false) {
    const locked = getLockedRing(times, new Date());
    const affected =
      locked &&
      (changesEveryTime || locked.timeId === id || changedDays.includes(locked.day));
    if (!affected) return false;
    Alert.alert(
      'Today’s alarm is locked',
      'You can’t change an alarm in the hour before it rings.'
    );
    return true;
  }

  function changeDays(next: Weekday[]) {
    const added = next.filter((day) => !days.includes(day));
    if (added.length > 0 && blockedByLock(added)) return false;
    setDays(next);
    return true;
  }

  function changeSettings(change: Partial<AlarmSettings>) {
    const next = { ...settings, ...change };
    setSettings(next);
    if ('volume' in change || 'extraLoud' in change) preview.setLoudness(next);
  }

  function pressSound(sound: SoundId) {
    if (playing === sound) return preview.stop();
    const next = { ...settings, sound };
    setSettings(next);
    preview.play(sound, next);
  }

  function playSample(words: string) {
    showToast(`“${words}”`);
    preview.say(words, settings);
  }

  function save() {
    const settingsChanged = (Object.keys(settings) as (keyof AlarmSettings)[]).some(
      (key) => settings[key] !== savedSettings[key]
    );
    if (!canSave || blockedByLock(days, settingsChanged)) return;
    saveTime({ id: existing?.id ?? `time-${Date.now()}`, hour, minute, days, enabled: true });
    saveSettings(settings);
    router.back();
  }

  function remove() {
    if (!existing || blockedByLock([])) return;
    removeTime(existing.id);
    router.back();
  }

  return (
    <View style={styles.screen}>
      <StatusBar style={sky.needsLightText ? 'light' : 'dark'} />
      <EarthBackground
        ref={earth}
        minute={minuteOfDay}
        layout={{ barBottom, sheetHeight, peekHeight }}
        onReady={() => earth.current?.setPulled?.(pulledDown ? 1 : 0)}
        onZoomIn={() => moveTo(true)}
      />

      <View pointerEvents="box-none" style={[styles.bar, { top: barTop }]}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={({ pressed }) => [
            styles.action,
            { backgroundColor: palette.card },
            pressed && styles.pressed,
          ]}>
          <Text maxFontSizeMultiplier={1.3} style={[styles.actionText, { color: palette.ink }]}>
            Cancel
          </Text>
        </Pressable>
        {pulledDown ? null : (
          <Text maxFontSizeMultiplier={1.3} style={[styles.dayPart, { color: onSky }]}>
            {describeDayPart(minuteOfDay)}
          </Text>
        )}
        <Pressable
          accessibilityRole="button"
          aria-disabled={!canSave}
          disabled={!canSave}
          onPress={save}
          style={({ pressed }) => [
            styles.action,
            { backgroundColor: palette.selected },
            !canSave && styles.saveDisabled,
            pressed && styles.pressed,
          ]}>
          <Text
            maxFontSizeMultiplier={1.3}
            style={[styles.actionText, { color: palette.onSelected }]}>
            Save
          </Text>
        </Pressable>
      </View>

      {pulledDown ? (
        <View style={[styles.zoom, { bottom: peekHeight + 22 }]}>
          {(
            [
              ['Zoom in', '+', ZOOM_STEP],
              ['Zoom out', '−', 1 / ZOOM_STEP],
            ] as const
          ).map(([label, sign, factor]) => (
            <Pressable
              key={label}
              accessibilityRole="button"
              accessibilityLabel={label}
              onPress={() => earth.current?.zoomBy?.(factor)}
              style={({ pressed }) => [styles.zoomButton, pressed && styles.pressed]}>
              <Text maxFontSizeMultiplier={1} style={styles.zoomText}>
                {sign}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      <PullSheet
        sheet={sheet}
        height={sheetHeight}
        peekHeight={peekHeight}
        bottomInset={insets.bottom}
        colors={palette}
        summaryLabel={`${time}, ${summarizeDays(days)}`}
        summary={
          <View style={styles.summary}>
            <Text
              maxFontSizeMultiplier={1.1}
              style={[styles.summaryTime, { color: palette.ink }]}>
              {time}
            </Text>
            <Text
              maxFontSizeMultiplier={1.2}
              style={[styles.summaryDetails, { color: palette.inkMuted }]}>
              {summarizeDays(days)}
              {'\n'}
              {getTaskInfo(settings.task).label}
            </Text>
          </View>
        }>
        <SheetCard colors={palette} style={styles.wheelCard}>
          <TimeWheel
            hour={hour}
            minute={minute}
            colors={palette}
            onChange={(nextHour, nextMinute) => {
              setHour(nextHour);
              setMinute(nextMinute);
            }}
            onTooEarly={() =>
              showToast(
                `Alarms can ring from ${formatTime(EARLIEST_HOUR, 0)} to ${formatTime(23, 59)}.`
              )
            }
          />
        </SheetCard>
        <DaysCard
          days={days}
          colors={palette}
          note={movedDays.join(' ')}
          onChange={changeDays}
        />

        <Text accessibilityRole="header" style={[styles.heading, { color: palette.ink }]}>
          Alarm sound
        </Text>
        <SoundCards
          settings={settings}
          playing={playing}
          colors={palette}
          onChange={changeSettings}
          onPressSound={pressSound}
        />

        <Text accessibilityRole="header" style={[styles.heading, { color: palette.ink }]}>
          Spoken reminders
        </Text>
        <RemindersCard
          settings={settings}
          time={time}
          colors={palette}
          onChange={changeSettings}
          onSample={playSample}
        />

        <Text accessibilityRole="header" style={[styles.heading, { color: palette.ink }]}>
          Photo task
        </Text>
        <PhotoTaskCard
          task={settings.task}
          colors={palette}
          onChange={(task) => changeSettings({ task })}
        />

        {existing ? (
          <Pressable
            accessibilityRole="button"
            onPress={remove}
            style={({ pressed }) => pressed && styles.pressed}>
            <SheetCard colors={palette} style={styles.delete}>
              <Text style={[styles.actionText, { color: palette.danger }]}>Delete time</Text>
            </SheetCard>
          </Pressable>
        ) : null}
      </PullSheet>
      <Toast message={message} top={barBottom + 10} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden' },
  bar: {
    position: 'absolute',
    left: 14,
    right: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  action: {
    minWidth: 84,
    minHeight: BUTTON_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 999,
  },
  actionText: { fontSize: 16, fontWeight: '600' },
  saveDisabled: { opacity: 0.45 },
  dayPart: { flexShrink: 1, fontSize: 16, fontWeight: '700' },
  pressed: { opacity: 0.55 },
  zoom: { position: 'absolute', right: 14, gap: 8 },
  zoomButton: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 23,
    backgroundColor: 'rgba(6, 28, 48, 0.62)',
  },
  zoomText: { fontSize: 26, lineHeight: 30, color: '#FFFFFF' },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 64,
  },
  summaryTime: {
    fontSize: 36,
    fontWeight: '700',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  summaryDetails: {
    flexShrink: 1,
    fontSize: 16,
    lineHeight: 20,
    fontWeight: '600',
    textAlign: 'right',
  },
  wheelCard: { paddingVertical: 6 },
  heading: {
    marginTop: 10,
    marginHorizontal: 6,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  delete: { alignItems: 'center', justifyContent: 'center', minHeight: 50 },
});
