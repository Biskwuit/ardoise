import { decode } from 'html-entities';

/** Converts PRONOTE rich-text HTML into readable plain text, keeping line breaks. */
export function htmlToText(html?: string) {
  if (!html) return '';
  return decode(
    html
      .replace(/<\s*br\s*\/?>/gi, '\n')
      .replace(/<\/\s*(p|div|li|h\d|tr)\s*>/gi, '\n')
      .replace(/<\s*li[^>]*>/gi, '• ')
      .replace(/<[^>]+>/g, ''),
  )
    .replace(/ /g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function extractLinks(html?: string) {
  if (!html) return [] as { url: string; label: string }[];
  const out: { url: string; label: string }[] = [];
  const re = /<a[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) out.push({ url: decode(m[1]), label: htmlToText(m[2]) || m[1] });
  return out;
}
