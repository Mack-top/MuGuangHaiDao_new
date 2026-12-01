import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { players, playerItems, gmAuditLogs } from "@/db/schema";
import { ensureSeeded } from "@/lib/seed";
import { GM_ITEM_PACKAGES, ITEM_CATALOG } from "@/lib/muguang-domain";
import { eq, and, sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

async function applyGmItemChange(uid: string, itemId: number, deltaCount: number) {
  const [player] = await db
    .select()
    .from(players)
    .where(eq(players.uid, uid))
    .limit(1);
  if (!player) return false;

  // 若为角色核心货币属性，同步更新 players 表对应列
  if (itemId === 1) {
    await db
      .update(players)
      .set({ coin: Math.max(0, Number(player.coin) + deltaCount), updatedAt: new Date() })
      .where(eq(players.uid, uid));
  } else if (itemId === 2) {
    await db
      .update(players)
      .set({ star: Math.max(0, player.star + deltaCount), updatedAt: new Date() })
      .where(eq(players.uid, uid));
  } else if (itemId === 3) {
    const nextExp = Math.max(0, player.exp + deltaCount);
    const levelGain = Math.floor(deltaCount / 1000);
    await db
      .update(players)
      .set({
        exp: nextExp,
        level: Math.min(999, player.level + Math.max(0, levelGain)),
        updatedAt: new Date(),
      })
      .where(eq(players.uid, uid));
  } else if (itemId === 4) {
    await db
      .update(players)
      .set({ diamond: Math.max(0, player.diamond + deltaCount), updatedAt: new Date() })
      .where(eq(players.uid, uid));
  } else if (itemId === 5) {
    await db
      .update(players)
      .set({ waterCoin: Math.max(0, player.waterCoin + deltaCount), updatedAt: new Date() })
      .where(eq(players.uid, uid));
  } else if (itemId === 6) {
    await db
      .update(players)
      .set({ wood: Math.max(0, player.wood + deltaCount), updatedAt: new Date() })
      .where(eq(players.uid, uid));
  } else if (itemId === 8) {
    await db
      .update(players)
      .set({ prosperity: Math.max(0, player.prosperity + deltaCount), updatedAt: new Date() })
      .where(eq(players.uid, uid));
  }

  // 同时同步到背包 player_items 表
  const existing = await db
    .select()
    .from(playerItems)
    .where(and(eq(playerItems.uid, uid), eq(playerItems.itemId, itemId)))
    .limit(1);

  const meta = ITEM_CATALOG[itemId] || {
    id: itemId,
    name: `道具#${itemId}`,
    type: "material",
    desc: "GM发放道具",
  };

  if (existing.length > 0) {
    const nextCnt = Math.max(0, Number(existing[0].count) + deltaCount);
    await db
      .update(playerItems)
      .set({ count: nextCnt, updatedAt: new Date() })
      .where(eq(playerItems.id, existing[0].id));
  } else if (deltaCount > 0) {
    await db.insert(playerItems).values({
      uid,
      itemId,
      itemName: meta.name,
      itemType: meta.type,
      count: deltaCount,
      description: meta.desc,
    });
  }
  return true;
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ func: string }> }
) {
  try {
    await ensureSeeded();
    const { func } = await context.params;
    const { searchParams } = new URL(request.url);
    const body = await request.json().catch(() => ({}));

    const uid =
      searchParams.get("uid") || body.uid || "u_muguang_10001";
    const operatorRole = body.operatorRole || "super_admin";

    if (operatorRole !== "super_admin" && operatorRole !== "gm_operator") {
      return NextResponse.json(
        {
          err_code: 403,
          err_msg: `当前角色 [${operatorRole}] 无权执行 GM 指令 (${func})，请切换为超级管理员或 GM 运营角色`,
        },
        { status: 403 }
      );
    }

    let message = "";
    const endpoint = `POST /api/admin/v2/user_gm_item/${func}`;

    // 1. add_item / consume_item
    if (func === "add_item" || func === "consume_item") {
      const itemId = Number(searchParams.get("itemId") ?? body.itemId ?? 1);
      const rawCount = Number(
        searchParams.get("itemCount") ?? body.itemCount ?? 1000
      );
      const delta =
        func === "consume_item" ? -Math.abs(rawCount) : Math.abs(rawCount);

      await applyGmItemChange(uid, itemId, delta);
      const itemName = ITEM_CATALOG[itemId]?.name || `道具#${itemId}`;
      message =
        delta >= 0
          ? `GM 添加道具成功：${itemName} (ID:${itemId}) +${delta.toLocaleString()}`
          : `GM 扣除道具成功：${itemName} (ID:${itemId}) ${delta.toLocaleString()}`;
    }
    // 2. add_package (DebugGmPanelExtensions.addItemPackage)
    else if (func === "add_package") {
      const packageKey = body.packageKey || "NEWBIE_PACKAGE";
      const multiplier = Math.max(1, Number(body.multiplier || 1));
      const pkg = GM_ITEM_PACKAGES[packageKey];
      if (!pkg) {
        return NextResponse.json(
          { err_code: 400, err_msg: `道具包 ${packageKey} 不存在` },
          { status: 400 }
        );
      }
      for (const item of pkg.items) {
        await applyGmItemChange(uid, item.itemId, item.itemCount * multiplier);
      }
      message = `成功添加道具包【${pkg.name}】×${multiplier}（共 ${pkg.items.length}/${pkg.items.length} 种道具发放完成）`;
    }
    // 3. set_level (DebugGmPanelExtensions.setPlayerLevel)
    else if (func === "set_level") {
      const level = Number(searchParams.get("level") ?? body.level ?? 20);
      if (level < 1 || level > 999) {
        return NextResponse.json(
          { err_code: 400, err_msg: "等级必须在1-999之间" },
          { status: 400 }
        );
      }
      await db
        .update(players)
        .set({ level, exp: level * 500, updatedAt: new Date() })
        .where(eq(players.uid, uid));
      message = `玩家 (${uid}) 等级已设置为 Lv.${level}`;
    }
    // 4. set_gacha_count (DebugGmPanel._setGachaCount)
    else if (func === "set_gacha_count") {
      const gachaCount = Number(
        searchParams.get("gachaCount") ?? body.gachaCount ?? 50
      );
      await db
        .update(players)
        .set({ gachaCount, updatedAt: new Date() })
        .where(eq(players.uid, uid));
      message = `孵化次数已修改为 ${gachaCount}`;
    }
    // 5. set_battle_pass_stage (DebugGmPanel._setBattlePassStage)
    else if (func === "set_battle_pass_stage") {
      const targetStage = Number(
        searchParams.get("targetStage") ?? body.targetStage ?? 10
      );
      await db
        .update(players)
        .set({ battlePassStage: targetStage, updatedAt: new Date() })
        .where(eq(players.uid, uid));
      message = `BattlePass阶段已设置为 Lv.${targetStage}`;
    }
    // 6. claim_task (DebugGmPanel._addTask 快捷跳过任务/引导)
    else if (func === "claim_task") {
      const taskId = Number(
        searchParams.get("taskId") ?? body.taskId ?? 10591
      );
      await db
        .update(players)
        .set({
          guideCompleted: true,
          prosperity: sql`${players.prosperity} + 150`,
          updatedAt: new Date(),
        })
        .where(eq(players.uid, uid));
      message = `GM 快捷跳过任务/引导执行成功 (taskId: ${taskId})`;
    }
    // 7. clear_inventory (DebugGmPanelExtensions.clearInventory)
    else if (func === "clear_inventory") {
      if (operatorRole !== "super_admin") {
        return NextResponse.json(
          { err_code: 403, err_msg: "高危操作：仅超级管理员可执行清空背包" },
          { status: 403 }
        );
      }
      const confirmCode = body.confirmCode || "";
      if (confirmCode !== "CLEAR_ALL") {
        return NextResponse.json(
          { err_code: 400, err_msg: "确认码错误（需输入 CLEAR_ALL），操作已取消" },
          { status: 400 }
        );
      }
      await db.delete(playerItems).where(eq(playerItems.uid, uid));
      message = `背包已清空 (uid: ${uid})`;
    }
    // 8. reset_player (DebugGmPanelExtensions.resetPlayerData)
    else if (func === "reset_player") {
      if (operatorRole !== "super_admin") {
        return NextResponse.json(
          { err_code: 403, err_msg: "高危操作：仅超级管理员可重置玩家数据" },
          { status: 403 }
        );
      }
      const confirmCode = body.confirmCode || "";
      if (confirmCode !== "RESET_PLAYER_DATA") {
        return NextResponse.json(
          {
            err_code: 400,
            err_msg: "确认码错误（需输入 RESET_PLAYER_DATA），操作已取消",
          },
          { status: 400 }
        );
      }
      await db
        .update(players)
        .set({
          level: 1,
          exp: 0,
          coin: 50000,
          diamond: 300,
          star: 10,
          prosperity: 300,
          beachLevel: 1,
          gachaCount: 0,
          battlePassStage: 1,
          updatedAt: new Date(),
        })
        .where(eq(players.uid, uid));
      message = `玩家 (${uid}) 数据已重置为初始状态`;
    }
    // 9. batch_commands (DebugGmPanelExtensions.executeBatchCommands)
    else if (func === "batch_commands") {
      const commands: string[] = Array.isArray(body.commands)
        ? body.commands
        : [];
      const results: string[] = [];
      for (const cmd of commands) {
        const parts = cmd.trim().split(":");
        if (parts[0] === "add_item" && parts.length >= 3) {
          const id = parseInt(parts[1], 10);
          const cnt = parseInt(parts[2], 10);
          await applyGmItemChange(uid, id, cnt);
          results.push(`添加道具 ${id} x${cnt} 成功`);
        } else if (parts[0] === "set_level" && parts.length >= 2) {
          const lvl = Math.min(999, Math.max(1, parseInt(parts[1], 10)));
          await db
            .update(players)
            .set({ level: lvl, updatedAt: new Date() })
            .where(eq(players.uid, uid));
          results.push(`等级设为 ${lvl} 成功`);
        } else {
          results.push(`跳过未知指令: ${cmd}`);
        }
      }
      message = `批量指令执行完成 (${results.length} 条)：${results.join("；")}`;
    } else {
      return NextResponse.json(
        { err_code: 400, err_msg: `未知 GM 指令: ${func}` },
        { status: 400 }
      );
    }

    await db.insert(gmAuditLogs).values({
      operatorUid: uid,
      operatorRole,
      targetUid: uid,
      funcName: func,
      endpoint,
      payload: JSON.stringify(body),
      status: "SUCCESS",
      message,
    });

    return NextResponse.json({
      err_code: 0,
      message,
      data: { uid, func, message },
    });
  } catch (error) {
    return NextResponse.json(
      {
        err_code: 500,
        err_msg: error instanceof Error ? error.message : "GM execution error",
      },
      { status: 500 }
    );
  }
}
