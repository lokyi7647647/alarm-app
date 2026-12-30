import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  formatCountdown,
  getLockedRing,
  getNextRing,
  type AlarmTime,
} from '@/features/alarm/alarm-rules';
import { useAlarm } from '@/features/alarm/alarm-store';
import { AlarmTimeCard } from '@/features/alarm/components/alarm-time-card';
import { useNow } from '@/features/alarm/use-now';
import { colors, radius } from '@/lib/theme';

function showLockedAlert() {
  Alert.alert('This alarm is locked', 'You can’t change an alarm in the hour before it rings.');
}

export default function AlarmsScreen() {
  const insets = useSafeAreaInsets();
  const now = useNow();
  const { times, settings, setEnabled, removeTime } = useAlarm();
  const [editing, setEditing] = useState(false);

  const next = getNextRing(times, now);
  const locked = getLockedRing(times, now);
  // The display can be a few seconds old, so actions check the lock again.
  const isLocked = (id: string) => getLockedRing(times, new Date())?.timeId === id;

  function openTime(time: AlarmTime) {
    if (isLocked(time.id)) return showLockedAlert();
    router.push({ pathname: '/alarm-time', params: { id: time.id } });
  }

  function toggleTime(time: AlarmTime, enabled: boolean) {
    if (enabled || !isLocked(time.id)) return setEnabled(time.id, enabled);
    Alert.alert(
      'Turn off and miss today?',
      'This alarm rings in less than an hour. Turning it off now counts as a missed wake-up and breaks your streak.',
      [
        { text: 'Keep it on', style: 'cancel' },
        {
          text: 'Turn off',
          style: 'destructive',
          onPress: () => setEnabled(time.id, false),
        },
      ]
    );
  }

  function deleteTime(time: AlarmTime) {
    if (isLocked(time.id)) return showLockedAlert();
    removeTime(time.id);
  }

  return (
    <View style={styles.screen}>
      <Image
        source={require('@/assets/images/alarm-scene.webp')}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        contentPosition="top"
        accessible={false}
      />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 24 },
        ]}>
        <View style={styles.header}>
          <View style={styles.heading}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={styles.title}>
              Alarms
            </Text>
            {next ? (
              <Text style={styles.next}>Rings in {formatCountdown(next.at, now)}</Text>
            ) : null}
          </View>
          {times.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => setEditing(!editing)}
              style={({ pressed }) => [styles.edit, pressed && styles.pressed]}>
              <Text style={styles.editText}>{editing ? 'Done' : 'Edit'}</Text>
            </Pressable>
          ) : null}
        </View>

        {times.map((time) => (
          <AlarmTimeCard
            key={time.id}
            time={time}
            task={settings.task}
            locked={locked?.timeId === time.id}
            editing={editing}
            onPress={() => openTime(time)}
            onToggle={(enabled) => toggleTime(time, enabled)}
            onDelete={() => deleteTime(time)}
          />
        ))}
        {times.length === 0 ? (
          <Text style={styles.empty}>No alarm yet. Add a time and pick the days it rings.</Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setEditing(false);
            router.push('/alarm-time');
          }}
          style={({ pressed }) => [styles.add, pressed && styles.pressed]}>
          <SymbolView
            name={{ ios: 'plus', android: 'add', web: 'add' }}
            size={18}
            tintColor={colors.onAction}
          />
          <Text style={styles.addText}>Add time</Text>
        </Pressable>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 12, gap: 10 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    // Leaves the sky and hills in view between the title and the first card.
    paddingBottom: 138,
  },
  heading: { flexShrink: 1, gap: 2 },
  next: {
    fontSize: 15,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    color: colors.onBackground,
  },
  title: {
    fontSize: 38,
    fontWeight: '800',
    letterSpacing: -1.5,
    textTransform: 'uppercase',
    color: colors.onBackground,
  },
  edit: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: colors.pill,
  },
  editText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.onPill,
  },
  pressed: { opacity: 0.55 },
  empty: {
    padding: 20,
    fontSize: 16,
    lineHeight: 22,
    color: colors.inkMuted,
    backgroundColor: colors.card,
    borderRadius: radius.card,
    borderCurve: 'continuous',
  },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 50,
    borderRadius: radius.card,
    borderCurve: 'continuous',
    backgroundColor: colors.action,
  },
  addText: { fontSize: 16, fontWeight: '600', color: colors.onAction },
});
