# Econology: direct acquisition test

Prepared November 4, 2026; challenge redesigned December 23, 2026. Proposed page: `/challenge` ("Rate Shock"). Review the draft and check its production URL after explicit deployment approval before using the launch copy below. These are drafts, not published posts.

## First experiment

Offer a three-minute money challenge before asking people to create an account. Rate Shock is one illustrative year: the visitor starts with $3,000 in a 0% current account and a $1,200 credit card balance, then makes four decisions (split the money in January, react to a rate rise in April, a 15% share slide in July and a $600 bill in September). Every consequence is computed from their own choices and shown in their own numbers, in January dollars after inflation. The result names the costliest mistake, opens the matching first lesson from the curriculum, and can be shared with a friend. No ambassadors, paid ads, or school adoption claims.

Run one LinkedIn launch post and one relevant public-community post where current rules explicitly permit a founder to share a free resource. Answer comments personally and disclose founder affiliation. Do not bulk-post, scrape private groups, message individual students, or imply moderator endorsement. Candidate public community: r/SideProject; eligibility and current rules must be checked at posting time. This is a usability/word-of-mouth test, not proof that its audience matches student learners.

Use one channel-tagged challenge URL per post. The page persists only an allow-listed campaign label in the same browser for up to 14 days and uses existing first-party product events. No decisions, results or scores are transmitted.

LinkedIn URL after deployment:
https://www.econology.app/challenge?utm_source=linkedin&utm_medium=organic_social&utm_campaign=challenge_launch

Community URL after deployment:
https://www.econology.app/challenge?utm_source=sideproject&utm_medium=community&utm_campaign=challenge_launch

## LinkedIn launch draft

It's January. You have $3,000 and a $1,200 credit card balance. This year prices rise, the central bank raises rates twice, shares fall 15%, and a $600 bill turns up in September.

What do you do with the money?

I built Rate Shock, a free three-minute challenge on Econology. You make four decisions and watch the year play out in your own numbers: what the card really cost, what inflation took from idle cash, and what selling during a slide does. At the end it opens the lesson that matches the mistake you actually made. No account needed to play.

Try it, then send it to a friend and compare how you each finished:
[Insert the verified live LinkedIn challenge URL]

I'm the founder, and I'd appreciate specific feedback: which moment changed your mind, and where did you get stuck?

## Public-community draft

Title: I built a free three-minute money game you can play without signing up

I'm a high school student building Econology, a free money-and-markets learning app. I've been asking educators to share it, but that leaves a lot of steps between hearing about it and actually learning something.

So I built Rate Shock: one illustrative year with rising rates, a share-price slide and a surprise bill. You make four decisions, see what each one did to your money after inflation, and get pointed to the one lesson that fits your biggest mistake. It's an illustration to learn from, not a forecast or advice.

I'd value feedback on the experience: does it teach something useful, and does the next step feel clear?

[Insert the verified live community challenge URL]

I'm the founder. The challenge is free and requires no account.

## Two short-video scripts

1. "You have $3,000 and a credit card charging 21%. Rates are about to rise. Pay off the card, save, or invest? In Rate Shock's year, clearing the card in January was worth about $280 by December compared with changing nothing. It's one illustrative year, not a forecast. Play it free on Econology before creating an account."

2. "Shares fall 15% in six months. Do you sell? In Rate Shock, a balanced player who sells at the low ends the year about $210 behind one who holds, because the fund recovers by December. That's one illustrative year, and real markets keep no schedule. Play the free three-minute year on Econology."

## Measurement and decision

Primary outcome: new external accounts completing a real personalized lesson. Secondary: challenge completion, signup, and seven-day activity. Challenge completion is not a core lesson completion and must never increment or be presented as `first_lesson_completed`.

The challenge is a route in the main app (`/challenge`, lazy-loaded). A small multipage entry, `challenge.html`, carries its own title and share preview for link crawlers on Vercel; `/money-challenge.html` links redirect to `/challenge`. It submits five property-free interactions using existing RLS-protected product_events, never decisions or results. Anonymous finishers go to `/signup?next=/lesson/<concept>`; both Google and email signup now return them to that lesson. A registered source label is carried through signup, placement and actual lesson completion in the same browser. The existing metrics connector remains unavailable. Validate actual collection and admin access before claiming conversions.

Before scaling, verify `challenge_viewed`, `challenge_started`, `challenge_completed`, `challenge_share_clicked` and `challenge_signup_clicked` events, plus first-touch campaign persistence through both signup methods. See GROWTH_MEASUREMENT.md for the approved pilot protocol. Do not treat opening a share sheet as a confirmed share, or a copied link as a referred user. Filter repeat visits and self-tests from outcome counts.

Initial learning target, not a forecast: 100 qualified visits, 30 challenge completions and 10 real first lessons over seven days. Fewer visits means insufficient distribution; visits without completions means examine the challenge; completions without real lessons means examine signup and activation. No paid spending until attribution and the core completion event work.

## Operational status

- Public challenge: draft branch only; no production deployment authorized or performed.
- Launch posts and video scripts: prepared, not posted.
- Social publishing: requires a connected account; Metricool is an available option.
- Community distribution: requires an authorized account and verified current posting rules.
- Existing cold outreach: separate, unchanged.
- Automated growth review: add direct-content, community and referral experiments alongside outreach; report actual executions separately from queued drafts.
