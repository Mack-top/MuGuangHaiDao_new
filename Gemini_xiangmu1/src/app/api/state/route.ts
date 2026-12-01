import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  players,
  mushrooms,
  islandBuildings,
  playerItems,
  expeditionTasks,
  territoryWarTeams,
  lubanConfigs,
  gmAuditLogs,
  unpackRegistryTools,
} from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { desc, eq, asc } from "drizzle-orm";
import { ROLE_DEFINITIONS, MENU_CATALOG, GM_PRESET_PACKS, RoleCode } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await ensureSeeded();
    const uidParam = req.nextUrl.searchParams.get("uid") || "10086001";

    const allPlayers = await db.select().from(players).orderBy(asc(players.id));
    const currentPlayer =
      allPlayers.find((p) => p.uid === uidParam) || allPlayers[0];

    const [
      allMushrooms,
      allBuildings,
      allItems,
      allTasks,
      allTeams,
      allLuban,
      allGmLogs,
      allUnpackTools,
    ] = await Promise.all([
      db.select().from(mushrooms).orderBy(desc(mushrooms.score)),
      db.select().from(islandBuildings).orderBy(asc(islandBuildings.slotIndex)),
      db.select().from(playerItems).orderBy(asc(playerItems.itemId)),
      db.select().from(expeditionTasks).orderBy(asc(expeditionTasks.id)),
      db.select().from(territoryWarTeams).orderBy(asc(territoryWarTeams.rankPosition)),
      db.select().from(lubanConfigs).orderBy(asc(lubanConfigs.id)),
      db.select().from(gmAuditLogs).orderBy(desc(gmAuditLogs.id)),
      db.select().from(unpackRegistryTools).orderBy(asc(unpackRegistryTools.id)),
    ]);

    const roleCode = (currentPlayer?.role as RoleCode) || "island_player";
    const roleInfo = ROLE_DEFINITIONS[roleCode] || ROLE_DEFINITIONS.island_player;
    const accessibleMenus = MENU_CATALOG.filter((m) =>
      m.minRoles.includes(roleCode)
    );

    return NextResponse.json({
      ok: true,
      meta: {
        subjectRepo: "https://github.com/Mack-top/MuGuangHaiDao_new",
        wxAppId: "wx40672c6f884bb771",
        projectId: "proj__T8pni3-vQnkkBDV",
        gameId: "688ae3e6c9a7d5abbc4e8afb",
        engine: "Cocos Creator 3.8.4 + WeChat MiniGame (wxapkg v222/v223)",
        registeredModulesCount: 1085,
        coreGameModulesCount: 23,
        lubanTablesCount: 244,
        protoMessagesCount: {
          account_proto: 5,
          proto_com: 303,
          proto_c2s: 501,
          proto_s2c: 1168,
        },
      },
      currentPlayer,
      players: allPlayers,
      roleInfo,
      accessibleMenus,
      allMenus: MENU_CATALOG,
      rolesCatalog: ROLE_DEFINITIONS,
      gmPresetPacks: GM_PRESET_PACKS,
      mushrooms: allMushrooms,
      buildings: allBuildings,
      items: allItems,
      tasks: allTasks,
      teams: allTeams,
      lubanConfigs: allLuban,
      gmAuditLogs: allGmLogs,
      unpackRegistryTools: allUnpackTools,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Failed to load state",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const action = body.action;

    if (action === "reset_seed") {
      await ensureSeeded(true);
      return NextResponse.json({
        ok: true,
        message: "数据库已重置为暮光海岛 (v223) 初始逆向种子数据",
      });
    }

    if (action === "update_player_role") {
      const { uid, role, envCode } = body;
      await db
        .update(players)
        .set({
          role: role || "island_player",
          ...(envCode ? { envCode } : {}),
          updatedAt: new Date(),
        })
        .where(eq(players.uid, String(uid)));
      return NextResponse.json({
        ok: true,
        message: `玩家 ${uid} 角色权限已更新为 ${role}`,
      });
    }

    return NextResponse.json(
      { ok: false, error: "Unsupported state action" },
      { status: 400 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "State mutation error",
      },
      { status: 500 }
    );
  }
}
