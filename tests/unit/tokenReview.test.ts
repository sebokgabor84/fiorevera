// @vitest-environment node
/**
 * The monthly token review reminder (scripts/content/tokenReview.ts, docs/decisions/0006-monthly-token-review.md).
 * Pure functions with a fixed "today": no clock, no git. The routine itself is covered in tests/unit/operator.test.ts.
 */
import { describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { TOKEN_REVIEW, TOKEN_REVIEW_DAYS, readTokenReview, tokenReviewLine, tokenReviewStatus } from '../../scripts/content/tokenReview';

const record = (day: string): string => `# Monthly token review\n\nLast review: ${day}\n\n## Log\n\n| 2027-01-15 | … |\n`;

describe('the monthly token review reminder', () => {
  it('is due exactly when the last review is more than 30 days old (29 / 30 / 31)', () => {
    expect(TOKEN_REVIEW_DAYS).toBe(30);
    expect(tokenReviewStatus(record('2026-11-23'), '2026-12-22')).toMatchObject({ state: 'ok', daysOld: 29 });
    expect(tokenReviewStatus(record('2026-11-23'), '2026-12-23')).toMatchObject({ state: 'ok', daysOld: 30 });
    expect(tokenReviewStatus(record('2026-11-23'), '2026-12-24')).toMatchObject({ state: 'due', daysOld: 31, lastReviewed: '2026-11-23' });
  });

  it('counts across the March and October clock changes without losing a day', () => {
    expect(tokenReviewStatus(record('2027-03-01'), '2027-04-01').daysOld).toBe(31);
    expect(tokenReviewStatus(record('2027-10-01'), '2027-11-01').daysOld).toBe(31);
  });

  it('a missing record is "missing" and does not throw', () => {
    expect(tokenReviewStatus(null, '2026-11-30')).toMatchObject({ state: 'missing', lastReviewed: null, daysOld: null });
  });

  it('a malformed or impossible date is "unreadable"', () => {
    expect(tokenReviewStatus('# Monthly token review\n', '2026-11-30').state).toBe('unreadable');
    expect(tokenReviewStatus(record('23.11.2026'), '2026-11-30').state).toBe('unreadable');
    expect(tokenReviewStatus(record('2026-02-30'), '2026-11-30')).toMatchObject({ state: 'unreadable', lastReviewed: '2026-02-30' });
  });

  it('a date in the future is "future", never "ok"', () => {
    expect(tokenReviewStatus(record('2027-01-01'), '2026-11-30')).toMatchObject({ state: 'future', daysOld: -32 });
  });

  it('takes the "Last review:" line, not the newest log row', () => {
    expect(tokenReviewStatus(record('2026-10-01'), '2026-11-30')).toMatchObject({ state: 'due', lastReviewed: '2026-10-01' });
  });

  it('the admin gets a line that says where the steps are; the content role never does', () => {
    const due = tokenReviewStatus(record('2026-10-01'), '2026-11-30');
    expect(tokenReviewLine(due, 'admin')).toMatch(/the monthly token review is due \(last 2026-10-01, 60 days ago\).*docs\/operations\/token-review\.md.*tech-lead/);
    for (const state of [due, tokenReviewStatus(null, '2026-11-30'), tokenReviewStatus('broken', '2026-11-30'), tokenReviewStatus(record('2027-01-01'), '2026-11-30')]) {
      expect(tokenReviewLine(state, 'content')).toBeNull();
      expect(tokenReviewLine(state, 'admin')).toMatch(/token review/);
    }
    expect(tokenReviewLine(tokenReviewStatus(record('2026-11-23'), '2026-11-30'), 'admin')).toBeNull();
  });

  it('reads the working tree when there is no origin/main, and gives null instead of throwing when the file is gone', () => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'fv-token-review-'));
    try {
      expect(readTokenReview(root)).toBeNull();
      mkdirSync(path.join(root, path.dirname(TOKEN_REVIEW)), { recursive: true });
      writeFileSync(path.join(root, TOKEN_REVIEW), record('2026-11-23'));
      expect(readTokenReview(root)).toContain('Last review: 2026-11-23');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('the committed record is readable and names the pages and steps it promises', () => {
    const file = path.resolve(__dirname, '../..', TOKEN_REVIEW);
    expect(existsSync(file)).toBe(true);
    const text = readFileSync(file, 'utf8');
    expect(tokenReviewStatus(text, '2026-11-30').state).not.toBe('unreadable');
    expect(text).toMatch(/^Last review: \d{4}-\d{2}-\d{2}$/m);
    expect(text).toContain('https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md');
  });
});
