import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import { useEffect, useState } from 'react';

import type { AlarmSettings, SoundId } from './alarm-settings';
import { ALARM_SOUNDS } from './alarm-sounds';

const PREVIEW_MS = 14_000;
/** A gentle wake-up can take minutes, so the preview rises in a few seconds instead. */
const PREVIEW_RISE_MS = 4_000;
const RISE_STEP_MS = 100;
const START_LEVEL = 0.03;

type Loudness = Pick<AlarmSettings, 'volume' | 'extraLoud'>;

/** Quiet steps get closer together, which is how loudness sounds to people. */
function toLevel({ volume, extraLoud }: Loudness) {
  return Math.min(1, (volume / 100) ** 1.6 * (extraLoud ? 1.4 : 0.75));
}

class SoundPreview {
  private player: AudioPlayer | null = null;
  private stopTimer: ReturnType<typeof setTimeout> | undefined;
  private riseTimer: ReturnType<typeof setInterval> | undefined;
  private level = 0;
  private rise = 1;

  constructor(private readonly onChange: (playing: SoundId | null) => void) {}

  play(sound: SoundId, settings: AlarmSettings) {
    this.stop();
    // Lets people hear the sound when the phone is on silent.
    setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers' }).catch(() => {});

    const player = createAudioPlayer(ALARM_SOUNDS.find(({ id }) => id === sound)!.audio);
    this.player = player;
    this.level = toLevel(settings);
    this.rise = settings.gentleSeconds > 0 ? START_LEVEL : 1;
    player.loop = true;
    this.applyLevel();
    player.play();

    if (this.rise < 1) {
      this.riseTimer = setInterval(() => {
        this.rise = Math.min(1, this.rise + RISE_STEP_MS / PREVIEW_RISE_MS);
        this.applyLevel();
        if (this.rise === 1) clearInterval(this.riseTimer);
      }, RISE_STEP_MS);
    }
    this.stopTimer = setTimeout(() => this.stop(), PREVIEW_MS);
    this.onChange(sound);
  }

  setLoudness(loudness: Loudness) {
    this.level = toLevel(loudness);
    this.applyLevel();
  }

  say(text: string, loudness: Loudness) {
    this.stop();
    setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers' }).catch(() => {});
    Speech.speak(text, { language: 'en-US', volume: toLevel({ ...loudness, extraLoud: true }) });
  }

  stop() {
    clearTimeout(this.stopTimer);
    clearInterval(this.riseTimer);
    Speech.stop();
    if (!this.player) return;
    this.player.pause();
    this.player.remove();
    this.player = null;
    this.onChange(null);
  }

  private applyLevel() {
    if (this.player) this.player.volume = this.level * this.rise;
  }
}

/** Plays alarm sounds and spoken samples while the alarm is being set. Stops when the screen closes. */
export function useSoundPreview() {
  const [playing, setPlaying] = useState<SoundId | null>(null);
  const [preview] = useState(() => new SoundPreview(setPlaying));
  useEffect(() => () => preview.stop(), [preview]);
  return { playing, preview };
}
