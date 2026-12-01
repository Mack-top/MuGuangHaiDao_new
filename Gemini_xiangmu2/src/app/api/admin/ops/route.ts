import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  players,
  playerItems,
  territoryContests,
  payOrders,
  riskEvents,
  gmAuditLogs,
  unpackToolsRegistry,
} from "@/db/schema";
import { ensureSeeded } from "@/lib/seed";
import { eq, and } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    await ensureSeeded();
    const body = await request.json();
    const op = body.op as string;
    const uid = body.uid || "u_muguang_10001";
    const operatorRole = body.operatorRole || "super_admin";

    // 1. 切换争夺战阶段 (Preheat | Registration | Task | Battle | Settlement)
    if (op === "contest_stage_switch") {
      if (operatorRole !== "super_admin" && operatorRole !== "gm_operator") {
        return NextResponse.json(
          { err_code: 403, err_msg: "仅管理员或GM运营可切换争夺战阶段" },
          { status: 403 }
        );
      }
      const nextStage = body.stage || "Battle";
      await db.update(territoryContests).set({
        stage: nextStage,
        updatedAt: new Date(),
      });

      await db.insert(gmAuditLogs).values({
        operatorUid: uid,
        operatorRole,
        targetUid: "period_20260401",
        funcName: "ContestModule.switchStage",
        endpoint: "POST /api/admin/ops (contest_stage_switch)",
        payload: JSON.stringify({ stage: nextStage }),
        status: "SUCCESS",
        message: `小队争夺战期次 20260401 已切换至阶段：${nextStage}`,
      });

      return NextResponse.json({
        err_code: 0,
        message: `小队争夺战阶段已切换为【${nextStage}】`,
      });
    }

    // 2. 完成争夺战小队筹备任务 (C2LS_CompleteTerritoryWarTaskNow)
    if (op === "contest_task_finish") {
      const taskId = Number(body.taskId || 900002);
      const [ownTeam] = await db
        .select()
        .from(territoryContests)
        .where(eq(territoryContests.isOwnTeam, true))
        .limit(1);

      if (ownTeam) {
        const nextTasks = ownTeam.tasks.map((t) =>
          t.taskId === taskId
            ? { ...t, progress: t.target, status: "completed" }
            : t
        );
        await db
          .update(territoryContests)
          .set({
            tasks: nextTasks,
            accumulatedScore: ownTeam.accumulatedScore + 600,
            defensePower: ownTeam.defensePower + 250,
            updatedAt: new Date(),
          })
          .where(eq(territoryContests.id, ownTeam.id));
      }

      return NextResponse.json({
        err_code: 0,
        message: `小队任务 #${taskId} 已完成！小队积分 +600，海岛防御力 +250`,
      });
    }

    // 3. 队长提交争夺战战利品分配 (C2LS_SubmitTerritoryWarDistribution)
    if (op === "contest_distribute") {
      const [player] = await db
        .select()
        .from(players)
        .where(eq(players.uid, uid))
        .limit(1);

      if (player) {
        await db
          .update(players)
          .set({
            diamond: player.diamond + 300,
            coin: Number(player.coin) + 35000,
            star: player.star + 8,
            updatedAt: new Date(),
          })
          .where(eq(players.uid, uid));
      }

      return NextResponse.json({
        err_code: 0,
        message: `队长已提交本期争夺战战利品分配！全员发放：钻石 +300、菇菇币 +35,000、海岛星星 +8`,
      });
    }

    // 4. 商城充值订单创建或后台补发 (CreatePayOrder / PayDeliver)
    if (op === "pay_deliver") {
      const billNo = body.billNo;
      const [order] = await db
        .select()
        .from(payOrders)
        .where(eq(payOrders.billNo, billNo))
        .limit(1);

      if (!order) {
        return NextResponse.json(
          { err_code: 404, err_msg: "订单不存在" },
          { status: 404 }
        );
      }

      await db
        .update(payOrders)
        .set({ state: 300 })
        .where(eq(payOrders.id, order.id));

      const [targetPlayer] = await db
        .select()
        .from(players)
        .where(eq(players.uid, order.uid))
        .limit(1);

      if (targetPlayer) {
        await db
          .update(players)
          .set({
            diamond: targetPlayer.diamond + 680,
            coin: Number(targetPlayer.coin) + 68000,
            vipStatus: 1,
            updatedAt: new Date(),
          })
          .where(eq(players.uid, order.uid));
      }

      await db.insert(gmAuditLogs).values({
        operatorUid: uid,
        operatorRole,
        targetUid: order.uid,
        funcName: "PayManager.PayDeliver",
        endpoint: "POST /api/admin/ops (pay_deliver)",
        payload: JSON.stringify({ billNo, skuId: order.skuId }),
        status: "SUCCESS",
        message: `订单 ${billNo} (${order.productName}) 已完成发货 (State: 300 Delivered)`,
      });

      return NextResponse.json({
        err_code: 0,
        message: `订单【${order.billNo}】发货成功！目标玩家已到账 680 钻石与礼包道具`,
      });
    }

    if (op === "pay_create") {
      const skuId = Number(body.skuId || 1300301);
      const productName =
        body.productName || "三国名将·许褚菇限定直购礼盒 (MR_XU_CHU)";
      const amountCents = Number(body.amountCents || 6800);
      const billNo = `MG_ORDER_${Date.now()}`;

      await db.insert(payOrders).values({
        billNo,
        uid,
        skuId,
        productName,
        rechargeType: body.rechargeType || "GiftPack",
        payChannel: 2,
        amountCents,
        state: 300,
        rewardSummary: "立即到账：钻石 +680、孵化露珠 ×30、菇菇币 +80,000",
      });

      const [player] = await db
        .select()
        .from(players)
        .where(eq(players.uid, uid))
        .limit(1);
      if (player) {
        await db
          .update(players)
          .set({
            diamond: player.diamond + 680,
            coin: Number(player.coin) + 80000,
            updatedAt: new Date(),
          })
          .where(eq(players.uid, uid));
      }

      const [dew] = await db
        .select()
        .from(playerItems)
        .where(and(eq(playerItems.uid, uid), eq(playerItems.itemId, 4006)))
        .limit(1);
      if (dew) {
        await db
          .update(playerItems)
          .set({ count: Number(dew.count) + 30, updatedAt: new Date() })
          .where(eq(playerItems.id, dew.id));
      }

      return NextResponse.json({
        err_code: 0,
        message: `购买并自动发货【${productName}】成功（单号：${billNo}）！`,
      });
    }

    // 5. 风控引擎打分模拟 (RiskControlManager / RiskScoreEngine)
    if (op === "risk_simulate") {
      const mode = body.mode || "macro_bot"; // normal | macro_bot | fixed_pointer
      const elapsedMs = mode === "normal" ? 1680 : 190;
      const score =
        mode === "normal" ? 5 : mode === "macro_bot" ? 60 : 40;
      const riskLevel =
        score >= 50 ? "high" : score >= 25 ? "medium" : "low";
      const hits =
        mode === "normal"
          ? ["normal_interval"]
          : mode === "macro_bot"
            ? [
                "rapidActionMs (<800ms): +10",
                "lowVarianceWindow (stdDev < 180ms): +25",
                "fixedPointerPositionMinimum (>=20): +25",
              ]
            : [
                "productionCollectionStableBatchWindow: +15",
                "repeatedRouteMinimum (>=12): +25",
              ];

      await db.insert(riskEvents).values({
        uid,
        sessionId: `sess_audit_${Date.now().toString().slice(-5)}`,
        actionId:
          mode === "normal"
            ? "trade_ship_start"
            : "production_building_collect",
        sceneId: "main_island",
        result: "attempt",
        elapsedMs,
        score,
        riskLevel,
        hits,
      });

      await db
        .update(players)
        .set({ riskScore: score, riskLevel, updatedAt: new Date() })
        .where(eq(players.uid, uid));

      return NextResponse.json({
        err_code: 0,
        message: `风控评分引擎评估完成：风险等级 [${riskLevel.toUpperCase()}]，得分 ${score}，命中规则：${hits.join(" | ")}`,
      });
    }

    // 6. 解包工具库登记与状态更新 (遵循 解包工具/00_规范与说明)
    if (op === "registry_add_tool") {
      const {
        toolName,
        platform,
        version,
        purpose,
        usageCmd,
        sourceUrl,
        notes,
        runtimeEnv,
        authBasis,
      } = body;

      if (!toolName || !platform || !version || !purpose || !usageCmd) {
        return NextResponse.json(
          { err_code: 400, err_msg: "违反 02_记录字段规范：七项必填字段不能为空" },
          { status: 400 }
        );
      }

      if (!/^v\d+\.\d+\.\d+$/.test(version.trim())) {
        return NextResponse.json(
          {
            err_code: 400,
            err_msg: "违反 01_命名规范：版本号必须采用 SemVer 格式（例如 v1.2.0），禁止使用 latest/new",
          },
          { status: 400 }
        );
      }

      const safeSlug = toolName
        .split("（")[0]
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, "-");
      const entryPath = `01_解包工具/${platform === "wxmini" ? "微信小程序" : platform === "game" ? "游戏" : "APP"}/${platform}_${safeSlug}_${version.trim()}.md`;

      await db.insert(unpackToolsRegistry).values({
        toolName: toolName.trim(),
        platform: platform.trim(),
        version: version.trim(),
        purpose: purpose.trim(),
        usageCmd: usageCmd.trim(),
        sourceUrl: (sourceUrl || "https://github.com/Mack-top/MuGuangHaiDao_new").trim(),
        notes: (notes || "仅用于自有/书面授权目标；凭证见 secure_store，值不落盘").trim(),
        status: "已收录",
        lastVerifiedDate: new Date().toISOString().slice(0, 10),
        runtimeEnv: (runtimeEnv || "Node.js 22 / Windows 11").trim(),
        sha256: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        authBasis: (authBasis || "自有").trim(),
        entryPath,
      });

      return NextResponse.json({
        err_code: 0,
        message: `新工具【${toolName} (${version})】已按 13 列规范登记入库，生成路径：${entryPath}`,
      });
    }

    if (op === "registry_update_status") {
      const { id, status } = body;
      await db
        .update(unpackToolsRegistry)
        .set({
          status,
          lastVerifiedDate: new Date().toISOString().slice(0, 10),
        })
        .where(eq(unpackToolsRegistry.id, Number(id)));

      return NextResponse.json({
        err_code: 0,
        message: `工具条目 #${id} 状态已更新为【${status}】`,
      });
    }

    return NextResponse.json(
      { err_code: 400, err_msg: `未知后台操作: ${op}` },
      { status: 400 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        err_code: 500,
        err_msg: error instanceof Error ? error.message : "Admin ops failed",
      },
      { status: 500 }
    );
  }
}
