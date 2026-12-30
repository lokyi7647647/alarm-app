import { StyleSheet, Text, View } from 'react-native';

import type { SheetColors } from '@/lib/theme';

import { WHEEL_ROW, WHEEL_ROWS, WheelColumn } from './wheel-column';

const HOUR_ROWS = Array.from({ length: 24 }, (_, hour) => String(hour % 12 || 12));
const MINUTE_ROWS = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));
const PERIOD_ROWS = ['AM', 'PM'];

type Props = {
  hour: number;
  minute: number;
  colors: SheetColors;
  onChange: (hour: number, minute: number) => void;
};

/** Three rows tall. The hours go round all 24, so passing 12 changes AM and PM too. */
export function TimeWheel({ hour, minute, colors, onChange }: Props) {
  return (
    <View style={styles.wheel}>
      <View style={[styles.slot, { backgroundColor: colors.fill }]} />
      <WheelColumn
        label="Hour"
        loop
        rows={HOUR_ROWS}
        index={hour}
        onChange={(index) => onChange(index, minute)}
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
        onChange={(period) => onChange((hour % 12) + period * 12, minute)}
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
