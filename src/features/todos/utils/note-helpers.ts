import { formatDayMonthShort } from '@/features/calendar/types';
import { toDateKey } from '@/features/kanban/types';
import type { QuickNoteRecord } from '@/features/todos/types';
import { t } from '@/i18n';

const TAG_REGEX = /(?:^|[\s(])#([\p{L}\p{N}_-]{1,32})/gu;
const CHECKBOX_LINE_REGEX = /^\s*[-*]\s*\[([ xX])\]\s?(.*)$/;

export type NoteBodySegment =
  | {
      kind: 'text';
      startLine: number;
      endLine: number;
      text: string;
    }
  | {
      kind: 'checkbox';
      lineIndex: number;
      checked: boolean;
      text: string;
    };

export function parseNoteBodySegments(body: string): NoteBodySegment[] {
  const lines = body.split('\n');
  const segments: NoteBodySegment[] = [];
  let textBuffer: string[] = [];
  let textStart = 0;

  const flushText = (endLine: number) => {
    if (textBuffer.length > 0) {
      segments.push({
        kind: 'text',
        startLine: textStart,
        endLine,
        text: textBuffer.join('\n'),
      });
      textBuffer = [];
    }
  };

  for (let i = 0; i < lines.length; i += 1) {
    const m = lines[i].match(CHECKBOX_LINE_REGEX);
    if (m) {
      flushText(i - 1);
      segments.push({
        kind: 'checkbox',
        lineIndex: i,
        checked: m[1].toLowerCase() === 'x',
        text: m[2],
      });
    } else {
      if (textBuffer.length === 0) textStart = i;
      textBuffer.push(lines[i]);
    }
  }
  flushText(lines.length - 1);

  if (segments.length === 0) {
    segments.push({ kind: 'text', startLine: 0, endLine: 0, text: '' });
  }
  return segments;
}

export function extractNoteTags(title: string, body: string): string[] {
  const combined = `${title}\n${body}`;
  const seen = new Set<string>();
  const out: string[] = [];
  TAG_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TAG_REGEX.exec(combined)) !== null) {
    const tag = match[1].toLowerCase();
    if (!seen.has(tag)) {
      seen.add(tag);
      out.push(tag);
    }
  }
  return out;
}

export function getNoteDisplayTitle(note: Pick<QuickNoteRecord, 'title' | 'notes'>): string {
  const cleanTitle = note.title.trim();
  if (cleanTitle) return cleanTitle;
  const firstLine = note.notes
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l.length > 0);
  return firstLine || t('Без названия');
}

export function getNotePreviewLine(note: Pick<QuickNoteRecord, 'title' | 'notes'>): string {
  const lines = note.notes
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (note.title.trim()) {
    return lines[0] ?? '';
  }
  return lines[1] ?? '';
}

export function formatRelativeNoteTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const dateKey = toDateKey(d);
  const todayKey = toDateKey(now);
  if (dateKey === todayKey) {
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (dateKey === toDateKey(yesterday)) {
    return t('Вчера');
  }
  return formatDayMonthShort(dateKey);
}

export function countWords(title: string, body: string): number {
  const text = `${title} ${body}`.trim();
  if (!text) return 0;
  return text.split(/\s+/).filter(Boolean).length;
}
