import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, TextInput } from 'react-native';

import { sheetColors, tileColors, type SheetColors } from '@/lib/theme';

import type { AlarmSettings, ChangeSettings } from '../alarm-settings';
import { SettingRow, SheetCard } from './sheet-controls';

type Props = {
  settings: AlarmSettings;
  /** The chosen alarm time, such as "6:30 AM". */
  time: string;
  colors: SheetColors;
  onChange: ChangeSettings;
  onSample: (words: string) => void;
};

/** What the phone reads out when the alarm rings. */
export function RemindersCard({ settings, time, colors, onChange, onSample }: Props) {
  const label = settings.label.trim() || 'Your label goes here';
  const sampleButton = (name: string, words: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Play a sample of the ${name} reminder`}
      hitSlop={6}
      onPress={() => onSample(words)}
      style={({ pressed }) => [
        styles.sample,
        { backgroundColor: colors.fill },
        pressed && styles.pressed,
      ]}>
      <SymbolView
        name={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }}
        size={11}
        tintColor={colors.ink}
      />
      <Text maxFontSizeMultiplier={1.2} style={[styles.sampleText, { color: colors.ink }]}>
        Sample
      </Text>
    </Pressable>
  );

  return (
    <SheetCard colors={colors} style={styles.rows}>
      <SettingRow
        first
        colors={colors}
        icon={{ ios: 'clock.fill', android: 'schedule', web: 'schedule' }}
        tileColor={tileColors.time}
        label="Time"
        value={settings.speakTime}
        onChange={(speakTime) => onChange({ speakTime })}
        accessory={sampleButton('time', `It’s ${time}.`)}
      />
      <SettingRow
        colors={colors}
        icon={{ ios: 'cloud.sun.fill', android: 'partly_cloudy_day', web: 'partly_cloudy_day' }}
        tileColor={tileColors.weather}
        label="Weather"
        value={settings.speakWeather}
        onChange={(speakWeather) => onChange({ speakWeather })}
        accessory={sampleButton('weather', 'Sunny today, with a high of 18 degrees.')}
      />
      <SettingRow
        colors={colors}
        icon={{ ios: 'tag.fill', android: 'sell', web: 'sell' }}
        tileColor={tileColors.label}
        label="Label"
        value={settings.speakLabel}
        onChange={(speakLabel) => onChange({ speakLabel })}
        accessory={sampleButton('label', /[.!?]$/.test(label) ? label : `${label}.`)}
      />
      {settings.speakLabel ? (
        <TextInput
          accessibilityLabel="Words to read out"
          placeholder="Words to read out"
          placeholderTextColor={colors.inkMuted}
          value={settings.label}
          onChangeText={(text) => onChange({ label: text })}
          maxLength={60}
          returnKeyType="done"
          keyboardAppearance={colors === sheetColors.night ? 'dark' : 'light'}
          style={[styles.input, { backgroundColor: colors.fill, color: colors.ink }]}
        />
      ) : null}
    </SheetCard>
  );
}

const styles = StyleSheet.create({
  rows: { paddingVertical: 2, gap: 0 },
  sample: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 32,
    paddingLeft: 11,
    paddingRight: 13,
    borderRadius: 16,
  },
  sampleText: { fontSize: 14, fontWeight: '600' },
  pressed: { opacity: 0.55 },
  input: {
    minHeight: 44,
    marginLeft: 46,
    marginBottom: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderCurve: 'continuous',
    fontSize: 16,
    fontWeight: '600',
  },
});
