import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { players, gmAuditLogs } from "@/db/schema";
import { ensureSeeded } from "@/lib/seed";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    await ensureSeeded();
    const body = await request.json();

    // 1. 角色切换 / 环境切换
    if (body.action === "switch_role") {
      const uid = body.uid || "u_muguang_10001";
      const role = body.role || "super_admin";
      const env = body.env;

      const updateData: Record<string, unknown> = {
        role,
        updatedAt: new Date(),
      };
      if (env) updateData.env = env;

      await db.update(players).set(updateData).where(eq(players.uid, uid));
      const [updated] = await db
        .select()
        .from(players)
        .where(eq(players.uid, uid))
        .limit(1);

      return NextResponse.json({
        err_code: 0,
        data: {
          user: updated,
          token: updated?.token || "jwt_sim_token_muguang",
          expireMs: updated?.tokenExpireMs || Date.now() + 3600000,
        },
      });
    }

    // 2. 对应 223 新增的 TestSpecificLoginPanel.ts 指定测试凭证登录
    if (body.action === "specific_login") {
      const { env, uid, openId, token, expiryMinutes } = body;
      if (!env || !uid || !openId || !token) {
        return NextResponse.json(
          { err_code: 10003, err_msg: "请填写环境、uid、openId 和 token" },
          { status: 400 }
        );
      }
      const mins = Number(expiryMinutes ?? 30);
      if (Number.isNaN(mins) || mins < 0) {
        return NextResponse.json(
          { err_code: 10003, err_msg: "过期时间请输入大于或等于 0 的有效分钟数" },
          { status: 400 }
        );
      }

      const expireMs = Date.now() + Math.round(mins * 60000);
      const existing = await db
        .select()
        .from(players)
        .where(eq(players.uid, uid))
        .limit(1);

      if (existing.length > 0) {
        await db
          .update(players)
          .set({
            env,
            openId,
            token,
            tokenExpireMs: expireMs,
            updatedAt: new Date(),
          })
          .where(eq(players.uid, uid));
      } else {
        await db.insert(players).values({
          uid,
          openId,
          nickName: `指定登录账号_${uid.slice(-4)}`,
          avatar: "🧪",
          level: 10,
          exp: 500,
          coin: 88000,
          diamond: 500,
          star: 15,
          waterCoin: 200,
          wood: 1000,
          prosperity: 500,
          mrCapacity: 20,
          mrMaxScore: 2000,
          env,
          token,
          tokenExpireMs: expireMs,
          guideCompleted: true,
          role: "gm_operator",
        });
      }

      await db.insert(gmAuditLogs).values({
        operatorUid: uid,
        operatorRole: "gm_operator",
        targetUid: uid,
        funcName: "TestSpecificLoginPanel.saveAndRestart",
        endpoint: "POST /api/user/login",
        payload: JSON.stringify({ env, uid, openId, expiryMinutes: mins }),
        status: "SUCCESS",
        message: `使用指定测试账号登录，环境 ${env} (有效 ${mins} 分钟)`,
      });

      const [user] = await db
        .select()
        .from(players)
        .where(eq(players.uid, uid))
        .limit(1);

      return NextResponse.json({
        err_code: 0,
        data: {
          user,
          token: user.token,
          expireMs: user.tokenExpireMs,
        },
      });
    }

    // 3. 标准 LoginApi.betaLogin / wxLogin / ttLogin ({ gameId, platform, code })
    const targetUid = body.uid || "u_muguang_10001";
    const [user] = await db
      .select()
      .from(players)
      .where(eq(players.uid, targetUid))
      .limit(1);

    const expireMs = Date.now() + 24 * 3600 * 1000;
    const token = `mg_token_${targetUid}_${Date.now()}`;

    if (user) {
      await db
        .update(players)
        .set({ token, tokenExpireMs: expireMs, updatedAt: new Date() })
        .where(eq(players.uid, user.uid));
    }

    return NextResponse.json({
      err_code: 0,
      data: {
        user: {
          uid: user?.uid || targetUid,
          openId: user?.openId || body.code || "wx_open_id_sim",
          nickName: user?.nickName || "暮光岛主",
          role: user?.role || "player",
        },
        token,
        expireMs,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        err_code: 10001,
        err_msg: error instanceof Error ? error.message : "LoginFail",
      },
      { status: 500 }
    );
  }
}
