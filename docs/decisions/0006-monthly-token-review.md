# 0006 — A monthly token review, raised by the morning check, not run by a scheduler
Decided by Gabor, 2026-11-30 · Status: in force · Replaces: —

**Decision.** Once a month someone checks whether Claude Code has new ways to save tokens and applies them to the repository. The good-morning routine reminds the admin when `docs/operations/token-review.md` is more than 30 days old; the steps are in the `tech-lead` skill and the record file. Vera never sees the reminder.

**Why.** Claude Code's cost rules change every few weeks (cache lifetime, compaction, plugin and skill loading). The Pro plan is shared by two people, and the token diet of 2026-11-23 (pull request 25) cut the session boot from ≈ 32k tokens; without a recurring look that gain decays and new savings are missed.

**Not chosen.** A scheduled cloud agent: it lives in one person's account and spends that person's plan, against the shared-by-default principle. A GitHub Actions job: it needs an API key and the CI is not switched on (`docs/ci/README.md`). A date check in the session-start hook: it would cost tokens in every session, Vera's included, and need a second copy of the 30-day rule in bash.

**Consequences.** `scripts/content/tokenReview.ts` holds the rule as a pure function with its own tests (`tests/unit/tokenReview.test.ts`); the record's `Last review:` line is the only date it reads. A quiet month costs one changelog read and one line in the record, which travels with the next `goodbye` close commit.

**Reopen if.** CI with an API key is set up, or the reminder is ignored for two months in a row.
