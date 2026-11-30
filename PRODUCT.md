# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Team members** (editors and posters at a social media agency): work through a shared daily list of Instagram reels to recreate and post for creator "models". They spend the working day in the app on desktop, taking tasks and moving them Assigned → Made → Posted.
- **Agency owner / Admins**: set up models, variants, accounts and the reel library; want an at-a-glance view of the day's output, empty slots and missed reels, and the team's progress.

Both audiences matter equally: the daily board is the team's work surface and the owner's overview.

## Product Purpose

Replaces a shared spreadsheet tracker with real per-user logins. Every evening at a set UK time (default 18:00) it plans the next day: each Instagram account gets the reel(s) it must make and post, from a library of reel ideas. Success: nobody has to decide what to post, nothing is posted twice on the same account, and empty or missed slots are visible immediately.

## Positioning

Not a generic CRM or content calendar: the mechanism is automatic, rule-based daily assignment from a reel library (variant-tagged or "Any" reels, mixed in list order, not repeated per account by default), with alerts when the library runs dry.

## Operating Context

- Desktop-first, used through the working day; phone use is occasional.
- One shared workspace for the whole agency; everyone has their own login. Roles: Admin and Member.
- Daily rhythm: tomorrow is planned in the evening (default 18:00 UK, Europe/London) → team takes and completes tasks → unposted tasks become Missed after their day and their reels return to the pool.
- Instagram only. Account fields: handle. Reel fields: reference link (optional name).

## Capabilities and Constraints

- Screens: Today (shared daily board with stats, filters, "My tasks"), History, Reel library (lists, ordering, CSV/paste import), Models & accounts, Alerts, Settings & users.
- Terminology: Model (creator, e.g. Nova), Variant (e.g. Nova Guitar / Cosplay / V2), Account (Instagram handle), Reel (idea with reference link), List (e.g. "Summer"), Task (account × reel × day), statuses Assigned / Made / Posted / Missed, Empty slot, Alert.
- Settings with defaults: repeat rules (default: no repeat on the same account), reels per account per day (default 2, Day plan per day), planning time (18:00 UK), optional hand-entered views and likes.
- Stack: Next.js App Router, Tailwind CSS v4, Drizzle + libSQL (existing codebase).
- Open decision: whether "Any" reels should skip accounts that still have a matching variant reel further down the list.

## Brand Commitments

Product name "Reel CRM". No agency brand, logo or colours to follow; keep it neutral.

## Evidence on Hand

Demo data only (scripts/demo-data.mjs: models Nova, Ana and Lena, 11 accounts, 43 demo reels, 3 days of history). No real reel content, thumbnails, metrics or customer quotes exist; do not fabricate them.

## Product Principles

1. The day's work is obvious at a glance: what to make, for which account, and what is left.
2. The system decides; people execute. Assignment rules stay visible and predictable, never magic.
3. Problems surface themselves: empty slots and missed reels are impossible to overlook.
4. Fast for the team, legible for the owner: one board serves both.
