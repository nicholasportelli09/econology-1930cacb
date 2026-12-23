# 14-day challenge measurement
Use the existing `product_events` stream. Approved source labels: linkedin, sideproject, friend_share, money_challenge, producthunt, nust, erciyes; new institution labels must be registered internally as org_001 through org_999. No person-level identifiers, challenge decisions, results or scores in campaign properties. Never mix school participant names or addresses into URLs.

Example: /challenge?utm_source=nust&utm_campaign=challenge_launch (old `/money-challenge.html` links redirect there and keep their query).

The weekly challenge (a new illustrative year every Monday, 00:00 UTC) sends anonymous finishers to `/signup?next=/lesson/<concept>` for the lesson its assessment picked, so a new account lands in a real lesson; completing it is counted by the existing `first_lesson_completed` and `lesson_progress` measures, never by challenge events.

Challenge events carry no week or theme property: the week is read from when an event was recorded (a shared link to an earlier week is the exception), so outcomes can be compared week by week without sending anything new.

Both the current product stream and legacy analytics are disabled outside the official public domains (www.econology.app and econology.app); preview and local browsing therefore do not add production events. Never create real test accounts or save real lesson records in preview.

First-touch source is stored in the same browser for 14 days. Signing out clears it; different devices/storage-disabled sessions might not attribute. Repeated interactions are deduplicated by session in challenge reporting, and authenticated signups/lessons by user. Treat client telemetry as estimates, not certified enrolment; validate new users against auth users before reporting. Source labels cannot be trusted as proof of institutional distribution. Do not infer a completed share from share-click. Do not use challenge completions as real lesson completions.

## Minimal read-only aggregate query for the existing dashboard/SQL editor
Run as the authorized database administrator only, replacing the dates with the exact pilot window. Exclude test users/browser sessions before reporting. No schema migration required. A real lesson is counted only when the account was registered in the window, attributed by signup and the learner saved a lesson after the signup event.

```sql
WITH bounds AS (
  SELECT TIMESTAMPTZ '2027-01-01 00:00+00' AS start_at,
         TIMESTAMPTZ '2027-01-15 00:00+00' AS end_at
), ev AS (
  SELECT e.* FROM public.product_events e, bounds b
   WHERE e.created_at >= b.start_at AND e.created_at < b.end_at
    AND e.properties->>'campaign_name' = 'challenge_launch'
), challenge AS (
 SELECT properties->>'campaign_source' AS source,
  count(DISTINCT session_id) FILTER (WHERE event_name='challenge_viewed') AS visitors,
  count(DISTINCT session_id) FILTER (WHERE event_name='challenge_started') AS starters,
  count(DISTINCT session_id) FILTER (WHERE event_name='challenge_completed') AS completed,
  count(DISTINCT session_id) FILTER (WHERE event_name='challenge_signup_clicked') AS signup_clicks,
  count(DISTINCT session_id) FILTER (WHERE event_name='challenge_share_clicked') AS share_clicks
 FROM ev GROUP BY 1
), signups AS (
 SELECT DISTINCT ON (e.user_id) e.user_id, e.created_at AS signup_at,
  e.properties->>'campaign_source' AS source
 FROM ev e JOIN auth.users u ON u.id=e.user_id CROSS JOIN bounds b
 WHERE e.event_name='signup_completed' AND u.created_at >= b.start_at AND u.created_at < b.end_at
 ORDER BY e.user_id,e.created_at
), activated AS (
 SELECT DISTINCT s.user_id FROM signups s
 JOIN public.lesson_progress p ON p.user_id=s.user_id CROSS JOIN bounds b
 WHERE p.completed_at >= s.signup_at AND p.completed_at < b.end_at AND p.concept_id NOT LIKE 'video:%'
), cohort AS (
 SELECT s.source, count(*) AS new_verified_accounts, count(a.user_id) AS real_lesson_users
 FROM signups s LEFT JOIN activated a USING(user_id) GROUP BY s.source
)
SELECT coalesce(challenge.source,cohort.source) AS source, visitors, starters, completed,
 signup_clicks, share_clicks, coalesce(new_verified_accounts,0) AS new_verified_accounts,
 coalesce(real_lesson_users,0) AS real_lesson_users
 FROM challenge FULL JOIN cohort USING(source) ORDER BY source;
```

Use daily cohort and D7 returns only after seven full days have elapsed; aggregate by distinct user and identify a return from an authenticated product event on day 7. Current pilot does not expose a new admin dashboard or a new RPC. Confirm authenticated metrics transport, then consider adding a server-side reporting view. Do not count preview visits or test signups, nor promise full causal attribution.
