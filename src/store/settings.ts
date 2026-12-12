import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { SchemeVariant } from '@/theme/colors';

export type ThemeMode = 'system' | 'light' | 'dark';
export type Language = 'system' | 'fr' | 'en';

export type SubjectCustom = { color?: string; emoji?: string; alias?: string };

export type SimGrade = {
  id: string;
  subjectId: string;
  subjectName: string;
  value: number;
  outOf: number;
  coefficient: number;
};

export type NotificationPrefs = {
  enabled: boolean;
  grades: boolean;
  homework: boolean;
  news: boolean;
  messages: boolean;
  dailySummary: boolean;
  summaryHour: number;
};

type SettingsState = {
  themeMode: ThemeMode;
  seed: string;
  variant: SchemeVariant;
  pureBlack: boolean;
  language: Language;
  subjects: Record<string, SubjectCustom>;
  notifications: NotificationPrefs;
  /** keyed by `${accountId}:${periodId}` */
  simulations: Record<string, SimGrade[]>;
  showCanceledClasses: boolean;
  hideGradesOnHome: boolean;
  /** user accepted that AI questions go to ch.at */
  aiConsent: boolean;
  /** include grades/homework/timetable in AI requests */
  aiShareData: boolean;
  autoUpdateCheck: boolean;
  lastUpdateCheck: number;
  /** show the Cantine (Turboself) tab */
  canteenEnabled: boolean;
  /** bus relay (on the owner's Pi) and favourite stops */
  busRelayUrl: string;
  busToken: string;
  busStops: BusStop[];
  set: (patch: Partial<Omit<SettingsState, 'set' | 'setSubject' | 'setNotif' | 'setSim'>>) => void;
  setSubject: (key: string, patch: SubjectCustom | null) => void;
  setNotif: (patch: Partial<NotificationPrefs>) => void;
  setSim: (key: string, grades: SimGrade[]) => void;
};

export type BusStop = { id: string; name: string; town?: string };

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      themeMode: 'system',
      seed: '#32AB8E',
      variant: 'tonalSpot',
      pureBlack: false,
      language: 'system',
      subjects: {},
      notifications: {
        enabled: false,
        grades: true,
        homework: true,
        news: true,
        messages: true,
        dailySummary: true,
        summaryHour: 18,
      },
      simulations: {},
      showCanceledClasses: true,
      hideGradesOnHome: false,
      aiConsent: false,
      aiShareData: true,
      autoUpdateCheck: true,
      lastUpdateCheck: 0,
      canteenEnabled: false,
      busRelayUrl: 'https://bus.zizicabane.stream',
      busToken: '',
      busStops: [],
      set: (patch) => set(patch),
      setSubject: (key, patch) =>
        set((s) => {
          const subjects = { ...s.subjects };
          if (patch === null) delete subjects[key];
          else subjects[key] = { ...subjects[key], ...patch };
          return { subjects };
        }),
      setNotif: (patch) => set((s) => ({ notifications: { ...s.notifications, ...patch } })),
      setSim: (key, grades) => set((s) => ({ simulations: { ...s.simulations, [key]: grades } })),
    }),
    {
      name: 'ardoise-settings',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ set: _a, setSubject: _b, setNotif: _c, setSim: _d, ...rest }) => rest,
    },
  ),
);
