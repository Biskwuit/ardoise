/**
 * LLM access through ch.at: a free, keyless, OpenAI-compatible endpoint.
 * Everything sent here leaves the device for a third-party service, so callers
 * only send school data when the user has agreed to it (settings.aiShareData).
 */
import { fmt, fmtTime } from '@/lib/dates';
import { htmlToText } from '@/lib/html';
import { computeAverages, formatNum, isNumeric, on20 } from '@/lib/grades';
import type { GradesData, HomeworkItem, LessonItem } from '@/pronote/types';

export const AI_ENDPOINT = 'https://ch.at/v1/chat/completions';

export type AiMessage = { role: 'system' | 'user' | 'assistant'; content: string };

export class AiError extends Error {}

export async function aiChat(messages: AiMessage[], timeoutMs = 60_000): Promise<string> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(AI_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages }),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new AiError(`HTTP ${res.status}`);
    const json = await res.json();
    const content: unknown = json?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) throw new AiError('empty');
    return cleanAnswer(content);
  } catch (e) {
    if (e instanceof AiError) throw e;
    throw new AiError(ctrl.signal.aborted ? 'timeout' : 'network');
  } finally {
    clearTimeout(timer);
  }
}

/** Strip LaTeX delimiters and the odd markup the model emits; keep **bold** and lists. */
export function cleanAnswer(s: string) {
  return s
    .replace(/\\\(|\\\)|\\\[|\\\]/g, '')
    .replace(/\\times/g, '×')
    .replace(/\\cdot/g, '·')
    .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '($1)/($2)')
    .replace(/\\sqrt\{([^}]*)\}/g, '√($1)')
    .replace(/\^2\b/g, '²')
    .replace(/\^3\b/g, '³')
    .replace(/^#{1,6}\s+/gm, '')
    .trim();
}

export function systemPrompt(lang: 'fr' | 'en', name?: string) {
  return lang === 'fr'
    ? `Tu es l'assistant scolaire de l'application Ardoise${name ? `, tu aides ${name}` : ''}, un élève français. Réponds en français, de façon claire, bienveillante et concise. Pour les devoirs, explique la méthode et guide l'élève étape par étape plutôt que de donner directement la réponse finale. N'invente jamais de notes, de cours ou de devoirs : utilise uniquement les données fournies.`
    : `You are the school assistant of the Ardoise app${name ? `, helping ${name}` : ''}, a French student. Answer in English, clearly, kindly and concisely. For homework, explain the method and guide step by step rather than giving the final answer outright. Never invent grades, classes or homework: only use the data provided.`;
}

/** Compact plain-text summary of the student's data for the model. */
export function schoolContext(locale: string, d: { grades?: GradesData; homework?: HomeworkItem[]; lessons?: LessonItem[] }) {
  const out: string[] = [];
  const today = fmt(locale, Date.now(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  out.push(`Date du jour : ${today}`);
  if (d.lessons?.length) {
    out.push('\nEmploi du temps (semaine) :');
    for (const l of d.lessons.slice(0, 60)) {
      out.push(`- ${fmt(locale, l.start, { weekday: 'short', day: 'numeric' })} ${fmtTime(locale, l.start)}-${fmtTime(locale, l.end)} ${l.subject?.name ?? l.title}${l.canceled ? ' (annulé)' : ''}${l.test ? ' (contrôle)' : ''}`);
    }
  }
  if (d.homework?.length) {
    out.push('\nDevoirs :');
    for (const h of d.homework.slice(0, 40)) {
      out.push(`- pour ${fmt(locale, h.deadline, { weekday: 'long', day: 'numeric', month: 'short' })} · ${h.subject.name}${h.done ? ' (fait)' : ''} : ${htmlToText(h.description).replace(/\s+/g, ' ').slice(0, 300)}`);
    }
  }
  if (d.grades && (d.grades.grades.length || d.grades.subjects.length)) {
    const avg = computeAverages(d.grades.grades, d.grades.subjects);
    const overall = d.grades.overall && isNumeric(d.grades.overall) ? d.grades.overall.points : avg.overall;
    out.push(`\nMoyenne générale : ${formatNum(overall, 'fr')}/20`);
    out.push('Moyennes par matière :');
    for (const s of d.grades.subjects) {
      const v = avg.bySubject.get(s.subject.id);
      const cls = s.classAverage && isNumeric(s.classAverage) ? ` (classe ${formatNum((s.classAverage.points / (s.outOf?.points || 20)) * 20, 'fr')})` : '';
      out.push(`- ${s.subject.name} : ${formatNum(v, 'fr')}/20${cls}`);
    }
    out.push('Dernières notes :');
    for (const g of [...d.grades.grades].sort((a, b) => b.date - a.date).slice(0, 25)) {
      const n = on20(g.value, g.outOf);
      out.push(`- ${fmt(locale, g.date, { day: 'numeric', month: 'short' })} ${g.subject.name} : ${n !== undefined ? `${formatNum(n, 'fr')}/20` : 'non noté'} coef ${g.coefficient}${g.comment ? ` « ${g.comment} »` : ''}`);
    }
  }
  return out.join('\n');
}
