import { timingSafeEqual } from 'node:crypto';
import { Hono } from 'hono';
import { pool } from '../db/pool.js';

function verifyAdminKey(provided: string | undefined): 'ok' | 'unconfigured' | 'unauthorized' {
  const expected = process.env.ADMIN_API_KEY?.trim();
  if (!expected) return 'unconfigured';
  if (!provided) return 'unauthorized';

  const a = Buffer.from(provided.trim(), 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return 'unauthorized';
  return timingSafeEqual(a, b) ? 'ok' : 'unauthorized';
}

export function createAdminRoutes(): Hono {
  const app = new Hono();

  app.get('/v1/admin/overview', async (c) => {
    const authState = verifyAdminKey(c.req.header('X-Admin-Key'));
    if (authState === 'unconfigured') {
      return c.json(
        { error: 'admin_not_configured', message: 'ADMIN_API_KEY is not configured' },
        503,
      );
    }
    if (authState === 'unauthorized') {
      return c.json(
        { error: 'unauthorized', message: 'Invalid or missing X-Admin-Key' },
        401,
      );
    }

    const [totalsRes, activityRes, topGamesRes, recentEventsRes] = await Promise.all([
      pool.query<{
        users: number;
        linked_users: number;
        plus_active: number;
        total_runs: string;
        total_points: string;
      }>(
        `SELECT
           (SELECT COUNT(*)::int FROM users WHERE deleted_at IS NULL) AS users,
           (SELECT COUNT(*)::int FROM users WHERE deleted_at IS NULL AND auth_provider <> 'anonymous') AS linked_users,
           (SELECT COUNT(*)::int
            FROM profiles p
            JOIN users u ON u.id = p.user_id
            WHERE u.deleted_at IS NULL
              AND p.is_plus = true
              AND (p.plus_expires_at IS NULL OR p.plus_expires_at > now())) AS plus_active,
           (SELECT COUNT(*)::text FROM puzzle_runs) AS total_runs,
           (SELECT COALESCE(SUM(p.total_points), 0)::text
            FROM profiles p
            JOIN users u ON u.id = p.user_id
            WHERE u.deleted_at IS NULL) AS total_points`,
      ),
      pool.query<{
        new_today: number;
        new_7d: number;
        dau: number;
        wau: number;
        mau: number;
      }>(
        `SELECT
           COUNT(*) FILTER (
             WHERE created_at >= date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'
           )::int AS new_today,
           COUNT(*) FILTER (WHERE created_at >= now() - INTERVAL '7 days')::int AS new_7d,
           COUNT(*) FILTER (WHERE COALESCE(last_seen_at, updated_at) >= now() - INTERVAL '1 day')::int AS dau,
           COUNT(*) FILTER (WHERE COALESCE(last_seen_at, updated_at) >= now() - INTERVAL '7 days')::int AS wau,
           COUNT(*) FILTER (WHERE COALESCE(last_seen_at, updated_at) >= now() - INTERVAL '30 days')::int AS mau
         FROM users
         WHERE deleted_at IS NULL`,
      ),
      pool.query<{
        game_id: string;
        runs: number;
        avg_score: number;
      }>(
        `SELECT game_id,
                COUNT(*)::int AS runs,
                ROUND(AVG(score)::numeric, 1)::float8 AS avg_score
         FROM puzzle_runs
         GROUP BY game_id
         ORDER BY runs DESC, game_id ASC
         LIMIT 10`,
      ),
      pool.query<{
        id: string;
        user_id: string;
        event_type: string;
        platform: string;
        app_version: string | null;
        metadata: Record<string, unknown>;
        created_at: Date;
        display_name: string | null;
        country_flag: string | null;
      }>(
        `SELECT e.id,
                e.user_id,
                e.event_type,
                e.platform,
                e.app_version,
                e.metadata,
                e.created_at,
                p.display_name,
                p.country_flag
         FROM auth_events e
         LEFT JOIN profiles p ON p.user_id = e.user_id
         ORDER BY e.created_at DESC
         LIMIT 25`,
      ),
    ]);

    const t = totalsRes.rows[0];
    const a = activityRes.rows[0];

    return c.json({
      generatedAt: new Date().toISOString(),
      totals: {
        users: t?.users ?? 0,
        linkedUsers: t?.linked_users ?? 0,
        plusActive: t?.plus_active ?? 0,
        totalRuns: Number(t?.total_runs ?? 0),
        totalPoints: Number(t?.total_points ?? 0),
      },
      activity: {
        newToday: a?.new_today ?? 0,
        new7d: a?.new_7d ?? 0,
        dau: a?.dau ?? 0,
        wau: a?.wau ?? 0,
        mau: a?.mau ?? 0,
      },
      topGames: topGamesRes.rows.map((r) => ({
        gameId: r.game_id,
        runs: r.runs,
        avgScore: r.avg_score,
      })),
      recentAuthEvents: recentEventsRes.rows.map((r) => ({
        id: r.id,
        userId: r.user_id,
        eventType: r.event_type,
        platform: r.platform,
        appVersion: r.app_version,
        metadata: r.metadata,
        createdAt: r.created_at.toISOString(),
        displayName: r.display_name,
        countryFlag: r.country_flag,
      })),
    });
  });

  return app;
}
