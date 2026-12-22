CREATE INDEX IF NOT EXISTS product_events_created_idx ON public.product_events (created_at DESC);
CREATE INDEX IF NOT EXISTS app_errors_user_idx ON public.app_errors (user_id);

CREATE OR REPLACE FUNCTION public.launch_metrics(_start date, _end date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  result jsonb;
  s timestamptz := (_start::timestamp AT TIME ZONE 'UTC');
  e timestamptz := ((_end + 1)::timestamp AT TIME ZONE 'UTC');
  today date := (now() AT TIME ZONE 'UTC')::date;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'not authorized';
  END IF;

  WITH cohort AS (
    SELECT u.id AS user_id,
           (u.created_at AT TIME ZONE 'UTC')::date AS d0,
           (u.last_sign_in_at AT TIME ZONE 'UTC')::date AS last_in
    FROM auth.users u
    WHERE u.created_at >= s AND u.created_at < e
  ),
  placed AS (
    SELECT c.user_id FROM cohort c
    WHERE EXISTS (SELECT 1 FROM public.literacy_profiles lp WHERE lp.user_id = c.user_id)
  ),
  started AS (
    SELECT c.user_id FROM cohort c
    WHERE EXISTS (SELECT 1 FROM public.lesson_progress p
                  WHERE p.user_id = c.user_id AND p.concept_id NOT LIKE 'video:%')
       OR EXISTS (SELECT 1 FROM public.product_events pe
                  WHERE pe.user_id = c.user_id AND pe.event_name = 'lesson_started')
  ),
  done AS (
    SELECT c.user_id,
           (SELECT COUNT(*) FROM public.lesson_progress p
             WHERE p.user_id = c.user_id AND p.completed_at IS NOT NULL
               AND p.concept_id NOT LIKE 'video:%') AS lessons
    FROM cohort c
  ),
  activated AS (
    SELECT user_id, lessons FROM done WHERE lessons > 0
  ),
  activity AS (
    SELECT pe.user_id, (pe.created_at AT TIME ZONE 'UTC')::date AS d
      FROM public.product_events pe WHERE pe.user_id IN (SELECT user_id FROM cohort)
    UNION
    SELECT ae.user_id, (ae.created_at AT TIME ZONE 'UTC')::date
      FROM public.analytics_events ae WHERE ae.user_id IN (SELECT user_id FROM cohort)
    UNION
    SELECT p.user_id, (p.completed_at AT TIME ZONE 'UTC')::date
      FROM public.lesson_progress p
      WHERE p.completed_at IS NOT NULL AND p.user_id IN (SELECT user_id FROM cohort)
    UNION
    SELECT c.user_id, c.last_in FROM cohort c WHERE c.last_in IS NOT NULL
  ),
  ret AS (
    SELECT
      COUNT(*) FILTER (WHERE c.d0 < today) AS d1_eligible,
      COUNT(*) FILTER (WHERE c.d0 < today AND EXISTS (
        SELECT 1 FROM activity a WHERE a.user_id = c.user_id AND a.d = c.d0 + 1)) AS d1_returned,
      COUNT(*) FILTER (WHERE c.d0 <= today - 7) AS d7_eligible,
      COUNT(*) FILTER (WHERE c.d0 <= today - 7 AND EXISTS (
        SELECT 1 FROM activity a WHERE a.user_id = c.user_id AND a.d BETWEEN c.d0 + 1 AND c.d0 + 7)) AS d7_returned,
      COUNT(*) FILTER (WHERE EXISTS (
        SELECT 1 FROM activity a WHERE a.user_id = c.user_id AND a.d BETWEEN c.d0 + 1 AND c.d0 + 7)) AS returned_week
    FROM cohort c
  ),
  watch AS (
    SELECT COUNT(*) AS n FROM cohort c
    WHERE EXISTS (SELECT 1 FROM public.user_portfolio up WHERE up.user_id = c.user_id)
  ),
  ev AS (
    SELECT pe.session_id, pe.user_id, pe.event_name, pe.page_path, pe.created_at
    FROM public.product_events pe
    WHERE pe.created_at >= s AND pe.created_at < e
  ),
  sess AS (
    SELECT COUNT(DISTINCT session_id) AS total FROM ev WHERE session_id IS NOT NULL
  ),
  err AS (
    SELECT COUNT(DISTINCT ae.session_id) AS n
    FROM public.app_errors ae
    WHERE ae.created_at >= s AND ae.created_at < e AND ae.session_id IS NOT NULL
  ),
  pv AS (
    SELECT session_id, page_path, created_at,
           LAG(page_path) OVER (PARTITION BY session_id ORDER BY created_at) AS prev_path,
           ROW_NUMBER() OVER (PARTITION BY session_id ORDER BY created_at DESC) AS rn_last
    FROM ev
    WHERE event_name = 'page_viewed' AND page_path IS NOT NULL AND session_id IS NOT NULL
  ),
  top_pages AS (
    SELECT page_path, COUNT(*) AS views, COUNT(DISTINCT session_id) AS visits
    FROM pv GROUP BY page_path ORDER BY COUNT(*) DESC, page_path LIMIT 15
  ),
  flows AS (
    SELECT prev_path, page_path, COUNT(*) AS n
    FROM pv WHERE prev_path IS NOT NULL AND prev_path <> page_path
    GROUP BY prev_path, page_path ORDER BY COUNT(*) DESC, prev_path, page_path LIMIT 15
  ),
  exits AS (
    SELECT page_path, COUNT(*) AS n
    FROM pv WHERE rn_last = 1
    GROUP BY page_path ORDER BY COUNT(*) DESC, page_path LIMIT 10
  ),
  features AS (
    SELECT event_name, COUNT(*) AS n, COUNT(DISTINCT user_id) AS users,
           COUNT(DISTINCT session_id) AS visits
    FROM ev
    WHERE event_name NOT IN ('page_viewed', 'session_started', 'app_error')
    GROUP BY event_name ORDER BY COUNT(*) DESC, event_name
  ),
  top_errors AS (
    SELECT LEFT(ae.message, 140) AS message, COALESCE(ae.route, '') AS route,
           COUNT(*) AS n, MAX(ae.created_at) AS last_seen
    FROM public.app_errors ae
    WHERE ae.created_at >= s AND ae.created_at < e
    GROUP BY 1, 2 ORDER BY COUNT(*) DESC, MAX(ae.created_at) DESC LIMIT 10
  ),
  daily AS (
    SELECT d0 AS d, COUNT(*) AS n FROM cohort GROUP BY d0
  ),
  n AS (
    SELECT
      (SELECT COUNT(*) FROM cohort) AS signups,
      (SELECT COUNT(*) FROM placed) AS placed,
      (SELECT COUNT(*) FROM started) AS started,
      (SELECT COUNT(*) FROM activated) AS activated,
      (SELECT COALESCE(SUM(lessons), 0) FROM activated) AS lessons,
      (SELECT total FROM sess) AS sessions,
      (SELECT n FROM err) AS err_sessions,
      (SELECT n FROM watch) AS watchers
  )
  SELECT jsonb_build_object(
    'new_accounts', n.signups,
    'placement_completed', n.placed,
    'lesson_started_users', n.started,
    'activated_users', n.activated,
    'activation_rate', CASE WHEN n.signups > 0 THEN ROUND(n.activated::numeric * 100 / n.signups, 1) ELSE 0 END,
    'lessons_per_activated_user', CASE WHEN n.activated > 0 THEN ROUND(n.lessons::numeric / n.activated, 2) ELSE 0 END,
    'watchlist_adopters', n.watchers,
    'watchlist_adoption_rate', CASE WHEN n.signups > 0 THEN ROUND(n.watchers::numeric * 100 / n.signups, 1) ELSE 0 END,
    'sessions_total', n.sessions,
    'sessions_with_errors', LEAST(n.err_sessions, n.sessions),
    'crash_free_rate', CASE WHEN n.sessions > 0
      THEN ROUND((n.sessions - LEAST(n.err_sessions, n.sessions))::numeric * 100 / n.sessions, 1) ELSE 100 END,
    'd1_eligible', ret.d1_eligible,
    'd1_returned', ret.d1_returned,
    'd1_retention_rate', CASE WHEN ret.d1_eligible > 0 THEN ROUND(ret.d1_returned::numeric * 100 / ret.d1_eligible, 1) ELSE 0 END,
    'd7_eligible', ret.d7_eligible,
    'd7_returned', ret.d7_returned,
    'd7_retention_rate', CASE WHEN ret.d7_eligible > 0 THEN ROUND(ret.d7_returned::numeric * 100 / ret.d7_eligible, 1) ELSE 0 END,
    'funnel', jsonb_build_array(
      jsonb_build_object('step', 'Visits', 'count', n.sessions),
      jsonb_build_object('step', 'Signed up', 'count', n.signups),
      jsonb_build_object('step', 'Finished placement', 'count', n.placed),
      jsonb_build_object('step', 'Started a lesson', 'count', n.started),
      jsonb_build_object('step', 'Completed a lesson', 'count', n.activated),
      jsonb_build_object('step', 'Came back within 7 days', 'count', ret.returned_week)
    ),
    'top_pages', COALESCE((SELECT jsonb_agg(jsonb_build_object('path', page_path, 'views', views, 'visits', visits) ORDER BY views DESC, page_path) FROM top_pages), '[]'::jsonb),
    'flows', COALESCE((SELECT jsonb_agg(jsonb_build_object('from', prev_path, 'to', page_path, 'count', n) ORDER BY n DESC, prev_path, page_path) FROM flows), '[]'::jsonb),
    'exit_pages', COALESCE((SELECT jsonb_agg(jsonb_build_object('path', page_path, 'count', n) ORDER BY n DESC, page_path) FROM exits), '[]'::jsonb),
    'features', COALESCE((SELECT jsonb_agg(jsonb_build_object('event', event_name, 'count', n, 'users', users, 'visits', visits) ORDER BY n DESC, event_name) FROM features), '[]'::jsonb),
    'top_errors', COALESCE((SELECT jsonb_agg(jsonb_build_object('message', message, 'route', route, 'count', n, 'last_seen', last_seen) ORDER BY n DESC) FROM top_errors), '[]'::jsonb),
    'daily_signups', COALESCE((SELECT jsonb_agg(jsonb_build_object('date', d, 'count', n) ORDER BY d) FROM daily), '[]'::jsonb)
  ) INTO result
  FROM n, ret;

  RETURN result;
END;
$function$;

REVOKE ALL ON FUNCTION public.launch_metrics(date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.launch_metrics(date, date) TO authenticated, service_role;