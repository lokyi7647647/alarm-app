import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { colors, radius } from '@/lib/theme';

import { describeDays, toClock, WEEKDAYS, type AlarmTime, type PhotoTask } from '../alarm-rules';
import { getTaskInfo } from '../photo-tasks';

type Props = {
  time: AlarmTime;
  task: PhotoTask;
  locked: boolean;
  editing: boolean;
  onPress: () => void;
  onToggle: (enabled: boolean) => void;
  onDelete: () => void;
};

export function AlarmTimeCard({
  time,
  task,
  locked,
  editing,
  onPress,
  onToggle,
  onDelete,
}: Props) {
  const { label, icon } = getTaskInfo(task);
  const { clock, period } = toClock(time.hour, time.minute);
  const name = `${clock} ${period}, ${describeDays(time.days)}`;
  const iconColor = time.enabled ? colors.chipIcon : colors.inkMuted;

  return (
    <View style={[styles.card, !time.enabled && styles.cardOff]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${name}, photo task ${label}${locked ? ', locked' : ''}`}
        accessibilityHint={locked ? undefined : 'Opens this alarm time for editing'}
        onPress={onPress}
        style={({ pressed }) => [styles.main, pressed && styles.pressed]}>
        <View style={styles.days}>
          {WEEKDAYS.map(({ day, letter }) => {
            const rings = time.days.includes(day);
            return (
              <View
                key={day}
                style={[
                  styles.day,
                  rings && {
                    backgroundColor: time.enabled ? colors.dayTile : colors.dayTileOff,
                  },
                ]}>
                <Text
                  maxFontSizeMultiplier={1.4}
                  style={[
                    styles.dayText,
                    !time.enabled && { color: colors.inkFaint },
                    rings && styles.dayTextRings,
                  ]}>
                  {letter}
                </Text>
              </View>
            );
          })}
        </View>
        <Text
          maxFontSizeMultiplier={1.4}
          style={[styles.time, !time.enabled && { color: colors.inkMuted }]}>
          {clock}
          <Text style={styles.period}> {period}</Text>
        </Text>
        <View style={styles.chips}>
          <View style={[styles.chip, !time.enabled && styles.chipOff]}>
            <SymbolView name={icon} size={14} tintColor={iconColor} />
            <Text style={styles.chipText}>{label}</Text>
          </View>
          {locked ? (
            <View style={[styles.chip, styles.chipOff]}>
              <SymbolView
                name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }}
                size={12}
                tintColor={colors.ink}
              />
              <Text style={styles.chipText}>Locked</Text>
            </View>
          ) : null}
        </View>
      </Pressable>

      <View style={styles.control}>
        {editing ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Delete ${name}`}
            onPress={onDelete}
            style={({ pressed }) => [styles.delete, pressed && styles.pressed]}>
            <SymbolView
              name={{ ios: 'trash', android: 'delete', web: 'delete' }}
              size={20}
              tintColor={colors.danger}
            />
          </Pressable>
        ) : (
          <Switch
            accessibilityLabel={name}
            value={time.enabled}
            onValueChange={onToggle}
            trackColor={{ true: colors.switchOn, false: colors.switchOff }}
            ios_backgroundColor={colors.switchOff}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    // Lines the switch up with the bottom of the task chip.
    alignItems: 'flex-end',
    paddingRight: 16,
    backgroundColor: colors.card,
    borderRadius: radius.card,
    borderCurve: 'continuous',
  },
  cardOff: { backgroundColor: colors.cardOff },
  main: { flex: 1, paddingLeft: 16, paddingVertical: 14, gap: 4 },
  pressed: { opacity: 0.55 },
  // Pulled left so the first letter lines up closer with the time below it.
  days: { flexDirection: 'row', gap: 3, marginLeft: -1 },
  day: {
    minWidth: 22,
    minHeight: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    borderCurve: 'continuous',
  },
  dayText: { fontSize: 13, fontWeight: '500', color: colors.inkSoft },
  dayTextRings: { fontWeight: '800', color: colors.ink },
  time: {
    fontSize: 46,
    lineHeight: 52,
    fontWeight: '500',
    letterSpacing: -2,
    fontVariant: ['tabular-nums'],
    color: colors.ink,
  },
  period: { fontSize: 20, fontWeight: '600', letterSpacing: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: radius.chip,
    borderCurve: 'continuous',
    backgroundColor: colors.chip,
  },
  chipOff: { backgroundColor: colors.chipOff },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.ink,
  },
  control: { paddingBottom: 14 },
  delete: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    backgroundColor: colors.chipOff,
  },
});
