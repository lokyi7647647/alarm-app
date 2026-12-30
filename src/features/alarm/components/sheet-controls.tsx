import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { PropsWithChildren, ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import type { SheetColors } from '@/lib/theme';

type CardProps = PropsWithChildren<{ colors: SheetColors; style?: StyleProp<ViewStyle> }>;

export function SheetCard({ colors, style, children }: CardProps) {
  return (
    <Animated.View style={[styles.card, { backgroundColor: colors.card }, style]}>
      {children}
    </Animated.View>
  );
}

type OptionProps = PropsWithChildren<{
  colors: SheetColors;
  selected: boolean;
  accessibilityLabel: string;
  role?: 'radio' | 'checkbox';
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}>;

/** A tappable choice that fills with the selected colour. */
export function OptionButton({
  colors,
  selected,
  accessibilityLabel,
  role = 'radio',
  onPress,
  style,
  children,
}: OptionProps) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel}
      aria-checked={selected}
      onPress={onPress}
      style={({ pressed }) => [
        styles.option,
        { backgroundColor: selected ? colors.selected : colors.fill },
        style,
        pressed && styles.pressed,
      ]}>
      {children}
    </Pressable>
  );
}

type SettingRowProps = {
  colors: SheetColors;
  icon: SymbolViewProps['name'];
  tileColor: string;
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  /** Shown between the label and the switch. */
  accessory?: ReactNode;
  first?: boolean;
};

export function SettingRow({
  colors,
  icon,
  tileColor,
  label,
  value,
  onChange,
  accessory,
  first,
}: SettingRowProps) {
  return (
    <View
      style={[
        styles.settingRow,
        !first && { borderTopWidth: 1, borderTopColor: colors.line },
      ]}>
      <View style={[styles.tile, { backgroundColor: tileColor }]}>
        <SymbolView name={icon} size={19} tintColor="#FFFFFF" />
      </View>
      <Text style={[styles.settingLabel, { color: colors.ink }]}>{label}</Text>
      {accessory}
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.selected, false: colors.switchOff }}
        ios_backgroundColor={colors.switchOff}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 14,
    gap: 10,
    borderRadius: 24,
    borderCurve: 'continuous',
    // The sheet turns light or dark with the chosen time.
    transitionProperty: 'backgroundColor',
    transitionDuration: 300,
  },
  option: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
    borderCurve: 'continuous',
  },
  pressed: { opacity: 0.55 },
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54 },
  tile: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    borderCurve: 'continuous',
  },
  settingLabel: { flex: 1, fontSize: 16, fontWeight: '600' },
});
