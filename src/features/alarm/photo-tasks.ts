import type { SymbolViewProps } from 'expo-symbols';

import type { PhotoTask } from './alarm-rules';

type TaskInfo = { id: PhotoTask; label: string; icon: SymbolViewProps['name'] };

export const PHOTO_TASKS: TaskInfo[] = [
  {
    id: 'toilet',
    label: 'Toilet',
    icon: { ios: 'toilet.fill', android: 'wc', web: 'wc' },
  },
  {
    id: 'sink',
    label: 'Sink',
    icon: { ios: 'sink.fill', android: 'faucet', web: 'faucet' },
  },
  {
    id: 'breakfast',
    label: 'Breakfast',
    icon: { ios: 'fork.knife', android: 'restaurant', web: 'restaurant' },
  },
  {
    id: 'outdoors',
    label: 'Outdoors',
    icon: { ios: 'tree.fill', android: 'park', web: 'park' },
  },
];

export function getTaskInfo(task: PhotoTask) {
  return PHOTO_TASKS.find((t) => t.id === task)!;
}
