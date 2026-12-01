import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  players,
  playerItems,
  mushrooms,
  islandBuildings,
  islandMissions,
  territoryContests,
  chatGroups,
  payOrders,
  riskEvents,
  gmAuditLogs,
  unpackToolsRegistry,
} from "@/db/schema";
import { ensureSeeded } from "@/lib/seed";
import { eq, desc, asc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await ensureSeeded();

    const { searchParams } = new URL(request.url);
    const uid = searchParams.get("uid") || "u_muguang_10001";

    const allPlayers = await db.select().from(players).orderBy(asc(players.id));
    const currentPlayer =
      allPlayers.find((p) => p.uid === uid) || allPlayers[0];

    const activeUid = currentPlayer.uid;

    const [
      items,
      playerMushrooms,
      buildings,
      missions,
      contests,
      groups,
      orders,
      risks,
      gmLogs,
      tools,
    ] = await Promise.all([
      db
        .select()
        .from(playerItems)
        .where(eq(playerItems.uid, activeUid))
        .orderBy(asc(playerItems.itemId)),
      db
        .select()
        .from(mushrooms)
        .where(eq(mushrooms.uid, activeUid))
        .orderBy(desc(mushrooms.score)),
      db
        .select()
        .from(islandBuildings)
        .where(eq(islandBuildings.uid, activeUid))
        .orderBy(asc(islandBuildings.id)),
      db
        .select()
        .from(islandMissions)
        .where(eq(islandMissions.uid, activeUid))
        .orderBy(asc(islandMissions.id)),
      db.select().from(territoryContests).orderBy(asc(territoryContests.rank)),
      db.select().from(chatGroups).orderBy(desc(chatGroups.id)),
      db.select().from(payOrders).orderBy(desc(payOrders.id)),
      db.select().from(riskEvents).orderBy(desc(riskEvents.id)).limit(25),
      db.select().from(gmAuditLogs).orderBy(desc(gmAuditLogs.id)).limit(30),
      db
        .select()
        .from(unpackToolsRegistry)
        .orderBy(asc(unpackToolsRegistry.id)),
    ]);

    return NextResponse.json({
      err_code: 0,
      data: {
        player: currentPlayer,
        allPlayers,
        items,
        mushrooms: playerMushrooms,
        buildings,
        missions,
        contests,
        chatGroups: groups,
        payOrders: orders,
        riskEvents: risks,
        gmLogs,
        unpackTools: tools,
      },
    });
  } catch (error) {
    console.error("GET /api/state error:", error);
    return NextResponse.json(
      {
        err_code: 500,
        err_msg: error instanceof Error ? error.message : "Internal server error",
      },
      { status: 500 }
    );
  }
}
