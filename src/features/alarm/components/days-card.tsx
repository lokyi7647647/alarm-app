import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { SheetColors } from '@/lib/theme';

import { summarizeDays, WEEKDAYS, type Weekday } from '../alarm-rules';
import { OptionButton, SheetCard } from './sheet-controls';

const EVERY_DAY = WEEKDAYS.map(({ day }) => day);
const WORK_DAYS: Weekday[] = [0, 1, 2, 3, 4];

type Props = {
  days: Weekday[];
  colors: SheetColors;
  /** Extra text, such as which days move here from another time. */
  note?: string;
  /** Returns false if the change isn't allowed. */
  onChange: (days: Weekday[]) => boolean;
};

export function DaysCard({ days, colors, note, onChange }: Props) {
  const isDaily = days.length === EVERY_DAY.length;
  const selectedNames = WEEKDAYS.filter(({ day }) => days.includes(day))
    .map(({ name }) => name.slice(0, 3))
    .join(', ');
  // Turning Daily off brings back the days that were picked before.
  const [beforeDaily, setBeforeDaily] = useState(isDaily ? WORK_DAYS : days);

  function toggleDaily() {
    if (isDaily) onChange(beforeDaily);
    else if (onChange(EVERY_DAY)) setBeforeDaily(days);
  }

  return (
    <SheetCard colors={colors}>
      <View style={styles.header}>
        <Text style={[styles.summary, { color: colors.ink }]}>
          {selectedNames || summarizeDays(days)}
        </Text>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel="Daily"
          aria-checked={isDaily}
          onPress={toggleDaily}
          style={({ pressed }) => [styles.daily, pressed && styles.pressed]}>
          <View
            style={[
              styles.box,
              isDaily
                ? { backgroundColor: colors.selected }
                : { borderWidth: 2, borderColor: colors.inkMuted },
            ]}>
            {isDaily ? (
              <SymbolView
                name={{ ios: 'checkmark', android: 'check', web: 'check' }}
                size={14}
                weight="bold"
                tintColor={colors.onSelected}
              />
            ) : null}
          </View>
          <Text style={[styles.dailyText, { color: colors.ink }]}>Daily</Text>
        </Pressable>
      </View>
      <View style={styles.days}>
        {WEEKDAYS.map(({ day, letter, name }) => {
          const selected = days.includes(day);
          return (
            <OptionButton
              key={day}
              role="checkbox"
              accessibilityLabel={name}
              colors={colors}
              selected={selected}
              onPress={() => onChange(selected ? days.filter((d) => d !== day) : [...days, day])}
              style={styles.day}>
              <Text
                maxFontSizeMultiplier={1.3}
                style={[styles.dayText, { color: selected ? colors.onSelected : colors.ink }]}>
                {letter}
              </Text>
            </OptionButton>
          );
        })}
      </View>
      {note ? <Text style={[styles.note, { color: colors.inkMuted }]}>{note}</Text> : null}
    </SheetCard>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  summary: { flexShrink: 1, fontSize: 20, fontWeight: '700', letterSpacing: -0.3 },
  daily: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    minHeight: 44,
    marginVertical: -6,
    paddingLeft: 12,
  },
  box: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 7,
    borderCurve: 'continuous',
  },
  dailyText: { fontSize: 16, fontWeight: '600' },
  pressed: { opacity: 0.55 },
  days: { flexDirection: 'row', gap: 6 },
  day: { minHeight: 46 },
  dayText: { fontSize: 16, fontWeight: '700' },
  note: { fontSize: 14, lineHeight: 19 },
});
