# Econology: direct acquisition test

Prepared November 4, 2026; challenge redesigned December 23, 2026 and made weekly the same day. Proposed page: `/challenge`. Review the draft and check its production URL after explicit deployment approval before using the launch copy below. These are drafts, not published posts.

## First experiment

Offer a three-minute money challenge before asking people to create an account. Each week (Monday 00:00 UTC) brings a new illustrative year. The visitor starts with money in a 0% current account and a credit card balance, then makes four decisions: split the money in January, react to the central bank in April, react to a share-price fall in July, and pay a surprise cost in September.

Five kinds of year take turns: Rate Shock (rates rise, shares slide), Slowdown (rates are cut, shares fall), Price Spike (high inflation), Boom and Bust (a boom, then a crash) and Short Month (a calm year until pay falls short). When a kind comes back, its numbers are new: the starting money, card balance, rates, inflation, share path and the surprise cost vary within set ranges. The numbers come from the week, so everyone playing that week gets the same year. A shared result links to that week, so a friend plays the same year. The first week (21 to 27 December 2026) is the original Rate Shock: $3,000, a $1,200 card balance, a 15% slide and a $600 bill. Unit tests generate ten years of weeks (520) and check, for every week, that the text has no gaps or broken numbers, that the claims it makes about shares (up or down by April, below or above the high in September, the September bounce), rates ("again" in July) and the player ("held on through the fall") match that week's numbers, and that holding beats selling at each decision. A second test plays every possible plan in 16 sample weeks and checks that the chart has room for all of them. Every consequence is computed from their own choices and shown in their own numbers, in January dollars after inflation. The result names the costliest mistake, opens the matching first lesson from the curriculum, and can be shared with a friend. No ambassadors, paid ads, or school adoption claims.

Run one LinkedIn launch post and one relevant public-community post where current rules explicitly permit a founder to share a free resource. Answer comments personally and disclose founder affiliation. Do not bulk-post, scrape private groups, message individual students, or imply moderator endorsement. Candidate public community: r/SideProject; eligibility and current rules must be checked at posting time. This is a usability/word-of-mouth test, not proof that its audience matches student learners.

Use one channel-tagged challenge URL per post. The page persists only an allow-listed campaign label in the same browser for up to 14 days and uses existing first-party product events. No decisions, results or scores are transmitted.

LinkedIn URL after deployment:
https://www.econology.app/challenge?utm_source=linkedin&utm_medium=organic_social&utm_campaign=challenge_launch

Community URL after deployment:
https://www.econology.app/challenge?utm_source=sideproject&utm_medium=community&utm_campaign=challenge_launch

## LinkedIn launch draft

Before posting, open the live page to see which year is running that week. These drafts quote no figures; a post that adds one must take it from that week's year.

It's January. You have some money, a credit card balance and a year you can't see coming. The central bank sets rates, share prices swing, and in September a cost turns up that you didn't plan for.

What do you do with the money?

I built a free three-minute money challenge on Econology, and the year changes every Monday. You make four decisions and watch the year play out in your own numbers: what the card really cost, what inflation took from idle cash, and what selling during a fall does. At the end it opens the lesson that matches the mistake you actually made. No account needed to play.

Play this week's year, then send it to a friend and compare how you each finished:
[Insert the verified live LinkedIn challenge URL]

I'm the founder, and I'd appreciate specific feedback: which moment changed your mind, and where did you get stuck?

## Public-community draft

Title: I built a free three-minute money game you can play without signing up

I'm a high school student building Econology, a free money-and-markets learning app. I've been asking educators to share it, but that leaves a lot of steps between hearing about it and actually learning something.

So I built a weekly money challenge: one illustrative year, with a new one every Monday. Rates, share prices and a surprise cost change from week to week. You make four decisions, see what each one did to your money after inflation, and get pointed to the one lesson that fits your biggest mistake. It's an illustration to learn from, not a forecast or advice.

I'd value feedback on the experience: does it teach something useful, and does the next step feel clear?

[Insert the verified live community challenge URL]

I'm the founder. The challenge is free and requires no account.

## Two short-video scripts

These two scripts use the first week's numbers (21 to 27 December 2026); later weeks have different numbers, so check that week's year before reusing a figure.

1. "You have $3,000 and a credit card charging 21%. Rates are about to rise. Pay off the card, save, or invest? In Rate Shock's year, clearing the card in January was worth about $280 by December compared with changing nothing. It's one illustrative year, not a forecast. Play it free on Econology before creating an account."

2. "Shares fall 15% in six months. Do you sell? In Rate Shock, a balanced player who sells at the low ends the year about $210 behind one who holds, because the fund recovers by December. That's one illustrative year, and real markets keep no schedule. Play the free three-minute year on Econology."

## Measurement and decision

Primary outcome: new external accounts completing a real personalized lesson. Secondary: challenge completion, signup, and seven-day activity. Challenge completion is not a core lesson completion and must never increment or be presented as `first_lesson_completed`.

The challenge is a route in the main app (`/challenge`, lazy-loaded). A small multipage entry, `challenge.html`, carries its own title and share preview for link crawlers on Vercel; `/money-challenge.html` links redirect to `/challenge`. It submits five property-free interactions using existing RLS-protected product_events, never decisions or results. Anonymous finishers go to `/signup?next=/lesson/<concept>`; both Google and email signup now return them to that lesson. A registered source label is carried through signup, placement and actual lesson completion in the same browser. The existing metrics connector remains unavailable. Validate actual collection and admin access before claiming conversions.

Before scaling, verify `challenge_viewed`, `challenge_started`, `challenge_completed`, `challenge_share_clicked` and `challenge_signup_clicked` events, plus first-touch campaign persistence through both signup methods. See GROWTH_MEASUREMENT.md for the approved pilot protocol. Do not treat opening a share sheet as a confirmed share, or a copied link as a referred user. Filter repeat visits and self-tests from outcome counts.

Because the year changes every Monday, compare completion rates within the same week, or across whole weeks, rather than across channels that ran in different weeks.

Initial learning target, not a forecast: 100 qualified visits, 30 challenge completions and 10 real first lessons over seven days. Fewer visits means insufficient distribution; visits without completions means examine the challenge; completions without real lessons means examine signup and activation. No paid spending until attribution and the core completion event work.

## Operational status

- Public challenge: draft branch only; no production deployment authorized or performed.
- Launch posts and video scripts: prepared, not posted.
- Social publishing: requires a connected account; Metricool is an available option.
- Community distribution: requires an authorized account and verified current posting rules.
- Existing cold outreach: separate, unchanged.
- Automated growth review: add direct-content, community and referral experiments alongside outreach; report actual executions separately from queued drafts.
