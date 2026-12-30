import type { AudioSource } from 'expo-audio';
import type { ImageSource } from 'expo-image';

import type { SoundId } from './alarm-settings';

type SoundInfo = { id: SoundId; name: string; cover: ImageSource; audio: AudioSource };

/** Short loops made for this app, so they are free to ship. */
export const ALARM_SOUNDS: SoundInfo[] = [
  {
    id: 'you-can-do-it',
    name: 'You can do it',
    cover: require('@/assets/images/sounds/you-can-do-it.webp'),
    audio: require('@/assets/sounds/you-can-do-it.wav'),
  },
  {
    id: 'first-light',
    name: 'First light',
    cover: require('@/assets/images/sounds/first-light.webp'),
    audio: require('@/assets/sounds/first-light.wav'),
  },
  {
    id: 'birdsong',
    name: 'Birdsong',
    cover: require('@/assets/images/sounds/birdsong.webp'),
    audio: require('@/assets/sounds/birdsong.wav'),
  },
  {
    id: 'marimba-hop',
    name: 'Marimba hop',
    cover: require('@/assets/images/sounds/marimba-hop.webp'),
    audio: require('@/assets/sounds/marimba-hop.wav'),
  },
  {
    id: 'twin-bell',
    name: 'Twin bell',
    cover: require('@/assets/images/sounds/twin-bell.webp'),
    audio: require('@/assets/sounds/twin-bell.wav'),
  },
  {
    id: 'beeper',
    name: 'Beeper',
    cover: require('@/assets/images/sounds/beeper.webp'),
    audio: require('@/assets/sounds/beeper.wav'),
  },
];
