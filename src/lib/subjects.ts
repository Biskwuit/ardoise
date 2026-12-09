import { useSettings } from '@/store/settings';

const EMOJI: [RegExp, string][] = [
  [/math/i, '📐'],
  [/fran[cç]ais|lettres|litt/i, '📚'],
  [/anglais|english|lv.*ang|ang.*lv/i, '🇬🇧'],
  [/espagnol/i, '🇪🇸'],
  [/allemand/i, '🇩🇪'],
  [/italien/i, '🇮🇹'],
  [/chinois/i, '🇨🇳'],
  [/arabe/i, '🌙'],
  [/portugais/i, '🇵🇹'],
  [/latin|grec|lca/i, '🏺'],
  [/hist|g[ée]o/i, '🏛️'],
  [/emc|moral|civique/i, '⚖️'],
  [/phys|chim/i, '⚗️'],
  [/svt|vie.*terre|bio/i, '🧬'],
  [/eps|sport|physique.*sportive/i, '⚽'],
  [/musi/i, '🎵'],
  [/art|dessin|plast/i, '🎨'],
  [/techno/i, '🛠️'],
  [/philo/i, '🤔'],
  [/ses|[ée]conom/i, '📈'],
  [/nsi|informatique|snt|num[ée]rique/i, '💻'],
  [/vie de classe|heure de vie/i, '🗣️'],
  [/cin[ée]ma|th[ée][aâ]tre/i, '🎬'],
  [/accompagnement|soutien|devoirs faits/i, '🤝'],
  [/sciences/i, '🔬'],
];

export const subjectKey = (name: string) => name.trim().toLowerCase();

export function defaultEmoji(name: string) {
  return EMOJI.find(([re]) => re.test(name))?.[1] ?? '📘';
}

function titleCase(s: string) {
  const lower = s.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

/** Display info for a subject, merging PRONOTE color with user customisation. */
export function useSubject(name?: string, color?: string) {
  const custom = useSettings((s) => (name ? s.subjects[subjectKey(name)] : undefined));
  const n = name ?? '—';
  return {
    name: custom?.alias || titleCase(n),
    emoji: custom?.emoji || defaultEmoji(n),
    color: custom?.color || color || '#888888',
  };
}

export function subjectInfoStatic(name: string, color?: string) {
  const custom = useSettings.getState().subjects[subjectKey(name)];
  return { name: custom?.alias || titleCase(name), emoji: custom?.emoji || defaultEmoji(name), color: custom?.color || color || '#888888' };
}
