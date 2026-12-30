import { StyleSheet, Text, View } from 'react-native';

import type { SheetColors } from '@/lib/theme';

import { EARLIEST_HOUR } from '../alarm-rules';
import { WHEEL_ROW, WHEEL_ROWS, WheelColumn } from './wheel-column';

const HOURS = Array.from({ length: 24 - EARLIEST_HOUR }, (_, i) => i + EARLIEST_HOUR);
const HOUR_ROWS = HOURS.map((hour) => String(hour % 12 || 12));
const MINUTE_ROWS = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));
const PERIOD_ROWS = ['AM', 'PM'];

type Props = {
  hour: number;
  minute: number;
  colors: SheetColors;
  onChange: (hour: number, minute: number) => void;
  /** AM was chosen for 12, 1 or 2 o'clock, which is before the earliest time. */
  onTooEarly: () => void;
};

/** Three rows tall. The hours run from 3 AM to 11 PM, so passing 12 changes AM and PM too. */
export function TimeWheel({ hour, minute, colors, onChange, onTooEarly }: Props) {
  function changePeriod(period: number) {
    const next = (hour % 12) + period * 12;
    if (next < EARLIEST_HOUR) onTooEarly();
    onChange(Math.max(EARLIEST_HOUR, next), minute);
  }

  return (
    <View style={styles.wheel}>
      <View style={[styles.slot, { backgroundColor: colors.fill }]} />
      <WheelColumn
        label="Hour"
        rows={HOUR_ROWS}
        index={hour - EARLIEST_HOUR}
        onChange={(index) => onChange(HOURS[index], minute)}
        colors={colors}
      />
      <Text
        accessible={false}
        maxFontSizeMultiplier={1}
        style={[styles.colon, { color: colors.ink }]}>
        :
      </Text>
      <WheelColumn
        label="Minute"
        loop
        rows={MINUTE_ROWS}
        index={minute}
        onChange={(index) => onChange(hour, index)}
        colors={colors}
      />
      <WheelColumn
        label="AM or PM"
        small
        rows={PERIOD_ROWS}
        index={hour < 12 ? 0 : 1}
        onChange={changePeriod}
        colors={colors}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wheel: {
    flexDirection: 'row',
    justifyContent: 'center',
    height: WHEEL_ROW * WHEEL_ROWS,
  },
  slot: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: WHEEL_ROW,
    height: WHEEL_ROW,
    borderRadius: 13,
    borderCurve: 'continuous',
  },
  colon: {
    width: 10,
    lineHeight: WHEEL_ROW * WHEEL_ROWS - 6,
    fontSize: 30,
    fontWeight: '600',
    textAlign: 'center',
  },
});
