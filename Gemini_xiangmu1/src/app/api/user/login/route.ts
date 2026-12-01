import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { players } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json().catch(() => ({}));
    const requestedUid = body.uid || "10086001";
    const gameId = body.gameId || "688ae3e6c9a7d5abbc4e8afb";
    const platform = body.platform ?? 999;
    const code = body.code || `wx_code_${requestedUid}`;

    const found = await db
      .select()
      .from(players)
      .where(eq(players.uid, String(requestedUid)));

    const player = found[0] ?? (await db.select().from(players))[0];

    if (!player) {
      return NextResponse.json(
        { err_code: 404, err_msg: "Player not found" },
        { status: 404 }
      );
    }

    const expireMs = Date.now() + 7 * 24 * 3600 * 1000;
    const token = `muguang_jwt_${player.uid}_${player.role}_v223`;

    return NextResponse.json({
      err_code: 0,
      data: {
        gameId,
        platform,
        code,
        user: {
          uid: player.uid,
          openId: player.openId,
          nickName: player.nickName,
          avatar: player.avatar,
          role: player.role,
          userLevel: player.userLevel,
          envCode: player.envCode,
        },
        token,
        expireMs,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        err_code: 500,
        err_msg: error instanceof Error ? error.message : "Login error",
      },
      { status: 500 }
    );
  }
}
