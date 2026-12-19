import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { buildWhoopDashboardData } from "@/lib/whoop/build-summary";
import { fetchWhoopCollection, fetchWhoopProfile } from "@/lib/whoop/client";
import { getWhoopConnection, upsertWhoopConnection } from "@/lib/whoop/connection";
import { buildDashboardFromRows } from "@/lib/whoop/mappers";
import { loadWhoopSnapshotRows, syncWhoopSnapshots } from "@/lib/whoop/sync";
import { getValidWhoopAccessToken } from "@/lib/whoop/token";
import type { WhoopCycle, WhoopRecovery, WhoopSleep } from "@/lib/whoop/types";

const LIVE_SYNC_DAYS = 90;

/**
 * Force a WHOOP pull (recovery / cycles / sleep) using the OAuth session.
 * Prefer this from the Wearables “Update” control; GET /api/whoop/data also
 * refreshes when the last sync is stale.
 */
export async function POST() {
  const accessToken = await getValidWhoopAccessToken();
  if (!accessToken) {
    return NextResponse.json(
      { error: "not_connected", message: "Connect WHOOP before syncing." },
      { status: 401 }
    );
  }

  if (!isSupabaseConfigured()) {
    return liveSyncResponse(accessToken);
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let connection = await getWhoopConnection(supabase, user.id);
  const profile = await syncWhoopSnapshots(supabase, user.id, accessToken, {
    forceFull: !connection?.last_synced_at,
  });

  connection = await getWhoopConnection(supabase, user.id);
  if (profile && connection) {
    await upsertWhoopConnection(
      supabase,
      user.id,
      {
        accessToken,
        refreshToken: connection.refresh_token,
        expiresAt: connection.expires_at,
      },
      profile
    );
    connection = await getWhoopConnection(supabase, user.id);
  }

  const rows = await loadWhoopSnapshotRows(supabase, user.id);
  const dashboardProfile = connection
    ? connection.first_name || connection.last_name || connection.email
      ? {
          firstName: connection.first_name ?? "",
          lastName: connection.last_name ?? "",
          email: connection.email ?? "",
        }
      : null
    : profile
      ? {
          firstName: profile.first_name,
          lastName: profile.last_name,
          email: profile.email,
        }
      : null;

  return NextResponse.json(
    buildDashboardFromRows(rows, {
      connected: true,
      lastSyncedAt: connection?.last_synced_at ?? new Date().toISOString(),
      profile: dashboardProfile,
    })
  );
}

async function liveSyncResponse(accessToken: string) {
  const start = new Date();
  start.setUTCDate(start.getUTCDate() - LIVE_SYNC_DAYS);

  const [profile, recoveries, cycles, sleeps] = await Promise.all([
    fetchWhoopProfile(accessToken),
    fetchWhoopCollection<WhoopRecovery>(accessToken, "/v2/recovery", {
      start: start.toISOString(),
    }),
    fetchWhoopCollection<WhoopCycle>(accessToken, "/v2/cycle", {
      start: start.toISOString(),
    }),
    fetchWhoopCollection<WhoopSleep>(accessToken, "/v2/activity/sleep", {
      start: start.toISOString(),
    }),
  ]);

  if (!recoveries.length && !cycles.length && !sleeps.length && !profile) {
    return NextResponse.json(
      {
        error: "whoop_unavailable",
        message: "WHOOP API returned no data. Token may be invalid or scopes incomplete.",
      },
      { status: 502 }
    );
  }

  const data = buildWhoopDashboardData(profile, recoveries, cycles, sleeps);
  return NextResponse.json({
    ...data,
    connected: true,
    daysOnRecord: (data.latest ? 1 : 0) + data.history.length,
    lastSyncedAt: new Date().toISOString(),
  });
}
