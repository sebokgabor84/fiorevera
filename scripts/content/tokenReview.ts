/**
 * scripts/content/tokenReview.ts — is the monthly token review due? (docs/decisions/0006-monthly-token-review.md)
 *
 * The rule is a pure function over the record's text and today's date, so it is tested without a clock or a disk.
 * `readTokenReview` reads the record from `origin/main` first (a review on an unmerged branch does not count yet),
 * then from the working tree. Nothing here throws: a broken record must never cost Vera her morning.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { Role } from '../release/operator';
import { tryGit } from './lib/checkout';

export const TOKEN_REVIEW = 'docs/operations/token-review.md';
/** Due when the last review is MORE than this many days old. */
export const TOKEN_REVIEW_DAYS = 30;

export interface TokenReview {
  file: string;
  state: 'ok' | 'due' | 'missing' | 'unreadable' | 'future';
  lastReviewed: string | null;
  daysOld: number | null;
}

/** Day number in UTC, or null for a string that is not a real calendar day (2026-02-30). */
const dayNumber = (day: string): number | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return null;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const time = Date.UTC(y, m - 1, d);
  const back = new Date(time);
  return back.getUTCFullYear() === y && back.getUTCMonth() === m - 1 && back.getUTCDate() === d ? time / 86_400_000 : null;
};

/** `today` is a local calendar day, YYYY-MM-DD (`localDay()` in scripts/release/operator.ts). */
export function tokenReviewStatus(record: string | null, today: string): TokenReview {
  const base = { file: TOKEN_REVIEW, lastReviewed: null, daysOld: null };
  if (record === null) return { ...base, state: 'missing' };
  const line = /^Last review: (\S+)\s*$/m.exec(record);
  const last = line ? dayNumber(line[1]) : null;
  const now = dayNumber(today);
  if (!line || last === null || now === null) return { ...base, lastReviewed: line?.[1] ?? null, state: 'unreadable' };
  const daysOld = now - last;
  const state = daysOld < 0 ? 'future' : daysOld > TOKEN_REVIEW_DAYS ? 'due' : 'ok';
  return { file: TOKEN_REVIEW, state, lastReviewed: line[1], daysOld };
}

/** The attention line for the admin, or null when there is nothing to say. Never shown to the content role. */
export function tokenReviewLine(review: TokenReview, role: Role): string | null {
  if (role !== 'admin' || review.state === 'ok') return null;
  const where = `the steps are in ${TOKEN_REVIEW} and the tech-lead skill, section "Token review"`;
  if (review.state === 'due') return `the monthly token review is due (last ${review.lastReviewed}, ${review.daysOld} days ago): ${where}`;
  if (review.state === 'missing') return `the token review record ${TOKEN_REVIEW} is missing: ${where}`;
  if (review.state === 'future') return `the token review record is dated in the future (${review.lastReviewed}): fix the "Last review:" line in ${TOKEN_REVIEW}`;
  return `the token review record has no readable "Last review: YYYY-MM-DD" line: fix ${TOKEN_REVIEW}`;
}

/** The record's text from `origin/main`, else the working tree, else null. */
export function readTokenReview(root: string): string | null {
  try {
    const committed = tryGit(root, ['show', `origin/main:${TOKEN_REVIEW}`]);
    if (committed) return committed;
    const file = path.join(root, TOKEN_REVIEW);
    return existsSync(file) ? readFileSync(file, 'utf8') : null;
  } catch {
    return null;
  }
}
