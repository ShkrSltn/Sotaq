import type { ReviewRating, VocabStatus, VocabWordRecord } from '@/features/language/types';
import { t } from '@/i18n';

export type ReviewPatch = Pick<
  VocabWordRecord,
  'status' | 'reviewCount' | 'intervalDays' | 'easeFactor' | 'nextReviewAt' | 'lastReviewedAt'
>;

export function computeReview(
  word: VocabWordRecord,
  rating: ReviewRating,
  now = new Date(),
): ReviewPatch {
  const baseEase = word.easeFactor > 0 ? word.easeFactor : 2.5;
  const baseInterval = word.intervalDays > 0 ? word.intervalDays : 0;

  let status: VocabStatus = word.status;
  let easeFactor = baseEase;
  let intervalDays = 0;

  if (rating === 'again') {
    status = 'learning';
    easeFactor = Math.max(1.3, Number((baseEase - 0.2).toFixed(2)));
  } else if (rating === 'good') {
    intervalDays = baseInterval < 1 ? 1 : Math.max(2, Math.round(baseInterval * baseEase));
    if (word.status === 'new') {
      status = 'learning';
    } else if (word.status === 'learning' && (word.reviewCount >= 2 || baseInterval >= 3)) {
      status = 'known';
    }
  } else {
    status = 'known';
    easeFactor = Math.min(3.0, Number((baseEase + 0.15).toFixed(2)));
    intervalDays = Math.max(4, Math.round(Math.max(2, baseInterval) * easeFactor));
  }

  const next = new Date(now);
  next.setDate(next.getDate() + intervalDays);

  return {
    status,
    reviewCount: word.reviewCount + 1,
    intervalDays,
    easeFactor,
    nextReviewAt: next.toISOString(),
    lastReviewedAt: now.toISOString(),
  };
}

export function formatDays(days: number): string {
  if (days >= 365) return t('{n} г.', { n: Math.round((days / 365) * 10) / 10 });
  if (days >= 60) return t('{n} мес.', { n: Math.round(days / 30) });
  return t('{n} дн.', { n: days });
}

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** Calendar days in local time from today to the given moment. */
export function daysUntil(iso: string, now = new Date()): number {
  return Math.round((startOfDay(new Date(iso)) - startOfDay(now)) / 86_400_000);
}

export function isToday(iso: string | null): boolean {
  return iso !== null && daysUntil(iso) === 0;
}
