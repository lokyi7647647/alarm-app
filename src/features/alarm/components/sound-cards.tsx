import { Host, Slider } from '@expo/ui';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { tileColors, type SheetColors } from '@/lib/theme';

import {
  GENTLE_OPTIONS,
  MIN_VOLUME,
  type AlarmSettings,
  type ChangeSettings,
  type SoundId,
} from '../alarm-settings';
import { ALARM_SOUNDS } from '../alarm-sounds';
import { OptionButton, SettingRow, SheetCard } from './sheet-controls';

type Props = {
  settings: AlarmSettings;
  playing: SoundId | null;
  colors: SheetColors;
  onChange: ChangeSettings;
  /** Chooses the sound and plays it, or stops it if it is playing. */
  onPressSound: (sound: SoundId) => void;
};

/** The sound, how loud it is, and how it starts. */
export function SoundCards({ settings, playing, colors, onChange, onPressSound }: Props) {
  const gentle = GENTLE_OPTIONS.find(({ seconds }) => seconds === settings.gentleSeconds);

  return (
    <>
      <SheetCard colors={colors}>
        <ScrollView
          horizontal
          accessibilityRole="radiogroup"
          showsHorizontalScrollIndicator={false}
          style={styles.strip}
          contentContainerStyle={styles.stripContent}>
          {ALARM_SOUNDS.map(({ id, name, cover }) => {
            const selected = settings.sound === id;
            const isPlaying = playing === id;
            return (
              <Pressable
                key={id}
                accessibilityRole="radio"
                accessibilityLabel={name}
                accessibilityHint={isPlaying ? 'Stops the preview' : 'Plays a preview'}
                aria-checked={selected}
                onPress={() => onPressSound(id)}
                style={({ pressed }) => [styles.sound, pressed && styles.pressed]}>
                <View
                  style={[styles.ring, { borderColor: selected ? colors.selected : 'transparent' }]}>
                  <Image source={cover} style={styles.cover} accessible={false} />
                  <View style={styles.play}>
                    <SymbolView
                      name={
                        isPlaying
                          ? { ios: 'stop.fill', android: 'stop', web: 'stop' }
                          : { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }
                      }
                      size={13}
                      tintColor="#FFFFFF"
                    />
                  </View>
                </View>
                <Text
                  maxFontSizeMultiplier={1.4}
                  style={[styles.soundName, { color: colors.ink }]}>
                  {name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={styles.volume}>
          <SymbolView
            name={{ ios: 'speaker.wave.1.fill', android: 'volume_down', web: 'volume_down' }}
            size={22}
            tintColor={colors.inkMuted}
          />
          <Host
            accessibilityLabel="Alarm volume"
            matchContents={{ vertical: true }}
            seedColor={colors.selected}
            style={styles.slider}>
            <Slider
              value={settings.volume}
              min={MIN_VOLUME}
              max={100}
              step={5}
              onValueChange={(volume) => onChange({ volume: Math.round(volume) })}
            />
          </Host>
          <SymbolView
            name={{ ios: 'speaker.wave.3.fill', android: 'volume_up', web: 'volume_up' }}
            size={24}
            tintColor={colors.inkMuted}
          />
        </View>
      </SheetCard>

      <SheetCard colors={colors} style={styles.rows}>
        <SettingRow
          first
          colors={colors}
          icon={{ ios: 'iphone.radiowaves.left.and.right', android: 'vibration', web: 'vibration' }}
          tileColor={tileColors.vibrate}
          label="Vibrate"
          value={settings.vibrate}
          onChange={(vibrate) => onChange({ vibrate })}
        />
        <SettingRow
          colors={colors}
          icon={{ ios: 'megaphone.fill', android: 'campaign', web: 'campaign' }}
          tileColor={tileColors.extraLoud}
          label="Extra loud effect"
          value={settings.extraLoud}
          onChange={(extraLoud) => onChange({ extraLoud })}
        />
      </SheetCard>

      <SheetCard colors={colors}>
        <View style={styles.cardHeader}>
          <Text style={[styles.cardTitle, { color: colors.ink }]}>Gentle wake-up</Text>
          <Text style={[styles.note, { color: colors.inkMuted }]}>{gentle?.long}</Text>
        </View>
        <View accessibilityRole="radiogroup" style={styles.chips}>
          {GENTLE_OPTIONS.map(({ seconds, short, long }) => {
            const selected = settings.gentleSeconds === seconds;
            return (
              <OptionButton
                key={seconds}
                accessibilityLabel={`Gentle wake-up, ${long}`}
                colors={colors}
                selected={selected}
                onPress={() => onChange({ gentleSeconds: seconds })}
                style={styles.chip}>
                <Text
                  maxFontSizeMultiplier={1.2}
                  style={[
                    styles.chipText,
                    { color: selected ? colors.onSelected : colors.ink },
                  ]}>
                  {short}
                </Text>
              </OptionButton>
            );
          })}
        </View>
      </SheetCard>
    </>
  );
}

const COVER = 84;

const styles = StyleSheet.create({
  // Runs to the edges of the card.
  strip: { marginHorizontal: -14, marginTop: -2, flexGrow: 0 },
  stripContent: { gap: 4, paddingHorizontal: 9 },
  sound: { width: COVER + 10, alignItems: 'center', gap: 4 },
  pressed: { opacity: 0.7 },
  ring: { padding: 2, borderWidth: 3, borderRadius: 25, borderCurve: 'continuous' },
  cover: { width: COVER, height: COVER, borderRadius: 20, borderCurve: 'continuous' },
  play: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: 'rgba(10, 20, 30, 0.78)',
  },
  soundName: { fontSize: 13, lineHeight: 17, fontWeight: '600', textAlign: 'center' },
  volume: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  slider: { flex: 1 },
  rows: { paddingVertical: 2, gap: 0 },
  cardHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    columnGap: 10,
  },
  cardTitle: { fontSize: 17, lineHeight: 22, fontWeight: '700', letterSpacing: -0.2 },
  note: { fontSize: 14, lineHeight: 19 },
  chips: { flexDirection: 'row', gap: 5 },
  chip: { minHeight: 44, borderRadius: 13 },
  chipText: { fontSize: 15, fontWeight: '700' },
});
