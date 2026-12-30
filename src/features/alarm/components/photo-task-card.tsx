import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';

import type { SheetColors } from '@/lib/theme';

import type { PhotoTask } from '../alarm-rules';
import { PHOTO_TASKS } from '../photo-tasks';
import { OptionButton, SheetCard } from './sheet-controls';

type Props = { task: PhotoTask; colors: SheetColors; onChange: (task: PhotoTask) => void };

export function PhotoTaskCard({ task, colors, onChange }: Props) {
  return (
    <SheetCard colors={colors}>
      <View accessibilityRole="radiogroup" style={styles.tasks}>
        {PHOTO_TASKS.map(({ id, label, icon }) => {
          const selected = task === id;
          const color = selected ? colors.onSelected : colors.ink;
          return (
            <OptionButton
              key={id}
              accessibilityLabel={`Photo task, ${label}`}
              colors={colors}
              selected={selected}
              onPress={() => onChange(id)}
              style={styles.task}>
              <SymbolView name={icon} size={26} tintColor={color} />
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                maxFontSizeMultiplier={1.2}
                style={[styles.taskText, { color }]}>
                {label}
              </Text>
            </OptionButton>
          );
        })}
      </View>
      <Text style={[styles.note, { color: colors.inkMuted }]}>
        If the photo check fails, solve 5 maths problems instead.
      </Text>
    </SheetCard>
  );
}

const styles = StyleSheet.create({
  tasks: { flexDirection: 'row', gap: 6 },
  task: { minHeight: 72, gap: 5, paddingHorizontal: 4 },
  taskText: { fontSize: 14, fontWeight: '600' },
  note: { fontSize: 14, lineHeight: 19 },
});
