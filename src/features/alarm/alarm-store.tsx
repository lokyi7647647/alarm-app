import { createContext, use, useState, type PropsWithChildren } from 'react';

import { upsertTime, type AlarmTime } from './alarm-rules';
import type { AlarmSettings } from './alarm-settings';
import { MOCK_SETTINGS, MOCK_TIMES } from './mock-alarm';

type AlarmStore = {
  times: AlarmTime[];
  settings: AlarmSettings;
  saveTime: (time: AlarmTime) => void;
  saveSettings: (settings: AlarmSettings) => void;
  removeTime: (id: string) => void;
  setEnabled: (id: string, enabled: boolean) => void;
};

const AlarmContext = createContext<AlarmStore | null>(null);

/** In-memory only: changes are lost on reload and nothing is scheduled with iOS yet. */
export function AlarmProvider({ children }: PropsWithChildren) {
  const [times, setTimes] = useState(MOCK_TIMES);
  const [settings, setSettings] = useState(MOCK_SETTINGS);

  return (
    <AlarmContext
      value={{
        times,
        settings,
        saveTime: (time) => setTimes((all) => upsertTime(all, time)),
        saveSettings: setSettings,
        removeTime: (id) => setTimes((all) => all.filter((t) => t.id !== id)),
        setEnabled: (id, enabled) =>
          setTimes((all) => all.map((t) => (t.id === id ? { ...t, enabled } : t))),
      }}>
      {children}
    </AlarmContext>
  );
}

export function useAlarm() {
  const store = use(AlarmContext);
  if (!store) throw new Error('useAlarm must be used inside AlarmProvider');
  return store;
}
