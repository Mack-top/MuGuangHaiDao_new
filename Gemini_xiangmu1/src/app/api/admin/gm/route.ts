import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  players,
  playerItems,
  expeditionTasks,
  gmAuditLogs,
  lubanConfigs,
  unpackRegistryTools,
} from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { and, eq } from "drizzle-orm";
import { GM_PRESET_PACKS, ROLE_DEFINITIONS, RoleCode } from "@/lib/rbac";

export const dynamic = "force-dynamic";

const ITEM_NAMES: Record<number, { name: string; category: string }> = {
  1: { name: "海岛星星 (Star)", category: "currency" },
  2: { name: "菇菇币 (Coin)", category: "currency" },
  3: { name: "暮光钻石 (Diamond)", category: "currency" },
  4: { name: "海岛体力 (Energy)", category: "currency" },
  11: { name: "领地护盾卡 (Shield)", category: "contest" },
  501: { name: "极速建造沙漏", category: "material" },
  502: { name: "暮光原木 (Wood)", category: "material" },
  503: { name: "深渊晶矿 (Ore)", category: "material" },
  3101: { name: "海域雷达信标", category: "radar" },
  4006: { name: "晨曦孵化露珠", category: "hatch" },
  4007: { name: "黄金沙滩建材包", category: "beach" },
  5002: { name: "传说蘑菇基因结晶", category: "hatch" },
};

async function upsertWarehouseItem(ownerUid: string, itemId: number, delta: number) {
  const meta = ITEM_NAMES[itemId] || {
    name: `道具 #${itemId}`,
    category: "material",
  };
  const rows = await db
    .select()
    .from(playerItems)
    .where(and(eq(playerItems.ownerUid, ownerUid), eq(playerItems.itemId, itemId)));

  if (rows[0]) {
    const nextCnt = Math.max(0, rows[0].count + delta);
    await db
      .update(playerItems)
      .set({ count: nextCnt, updatedAt: new Date() })
      .where(eq(playerItems.id, rows[0].id));
  } else if (delta > 0) {
    await db.insert(playerItems).values({
      ownerUid,
      itemId,
      itemName: meta.name,
      category: meta.category,
      quality: "SSR",
      count: delta,
      description: `GM后台指令(/admin/v2/user_gm_item/add_item)发放`,
    });
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const operatorUid = String(body.operatorUid || "10086001");
    const targetUid = String(body.targetUid || "10086001");
    const gmCommand = String(body.gmCommand || "add_item");
    const payload = body.payload || {};

    const opRows = await db
      .select()
      .from(players)
      .where(eq(players.uid, operatorUid));
    const operator = opRows[0];
    const operatorRole = ((operator?.role as RoleCode) || "island_player");
    const roleDef = ROLE_DEFINITIONS[operatorRole] || ROLE_DEFINITIONS.island_player;

    // Administrative sub-actions for Unpack Registry or Luban Configs
    if (gmCommand === "register_unpack_tool") {
      if (operatorRole !== "super_admin" && operatorRole !== "gm_operator") {
        return NextResponse.json(
          { ok: false, message: "权限不足：仅超级管理员或GM运维专员可登记逆向解包工具" },
          { status: 403 }
        );
      }
      const toolId = String(payload.toolId || `TOOL-${Date.now().toString().slice(-4)}`);
      const name = String(payload.name || "未命名工具");
      const category = String(payload.category || "01_解包工具");
      const platform = String(payload.platform || "微信小程序");
      const version = String(payload.version || "v1.0.0");
      const status = String(payload.status || "已收录");
      const authBoundary = String(
        payload.authBoundary || "仅对自有或已获书面授权的暮光海岛目标使用"
      );
      const commandTemplate = String(
        payload.commandTemplate || "wxapkg unpack <input.wxapkg> -o <out_dir> -wxid <APP_ID>"
      );

      await db.insert(unpackRegistryTools).values({
        toolId,
        name,
        category,
        platform,
        version,
        status,
        targetAppId: "wx40672c6f884bb771",
        authBoundary,
        commandTemplate,
      });

      await db.insert(gmAuditLogs).values({
        operatorUid,
        operatorRole,
        targetUid: "REGISTRY",
        gmCommand: "register_unpack_tool",
        endpoint: "POST /解包工具/_registry/tools.csv",
        payloadJson: JSON.stringify({ toolId, name, category, platform, version }),
        resultStatus: "SUCCESS",
        resultMessage: `已按《01_命名规范》《02_记录字段规范》收录工具 ${toolId} (${name} ${version})`,
      });

      return NextResponse.json({
        ok: true,
        message: `工具【${name} (${version})】已登记至 _registry/tools.csv`,
      });
    }

    // Check GM Command Permission
    if (!roleDef.allowedGmActions.includes(gmCommand)) {
      await db.insert(gmAuditLogs).values({
        operatorUid,
        operatorRole,
        targetUid,
        gmCommand,
        endpoint: `POST /admin/v2/user_gm_item/${gmCommand}`,
        payloadJson: JSON.stringify(payload),
        resultStatus: "DENIED",
        resultMessage: `RBAC拦截：角色 [${roleDef.name}] 无权执行 GM 指令 [${gmCommand}]`,
      });

      return NextResponse.json(
        {
          ok: false,
          message: `RBAC 权限拦截：当前角色【${roleDef.name}】无权执行 GM 指令【${gmCommand}】`,
        },
        { status: 403 }
      );
    }

    const targetRows = await db
      .select()
      .from(players)
      .where(eq(players.uid, targetUid));
    const targetPlayer = targetRows[0] || operator;

    if (!targetPlayer) {
      return NextResponse.json(
        { ok: false, message: "目标玩家 UID 不存在" },
        { status: 404 }
      );
    }

    let endpoint = `POST /admin/v2/user_gm_item/${gmCommand}`;
    let resultMessage = "";

    // 1. add_item / consume_item (DebugGmPanel._addItem)
    if (gmCommand === "add_item" || gmCommand === "consume_item") {
      const itemId = Number(payload.itemId || 2);
      const rawCount = Math.abs(Number(payload.itemCount || 1000));
      const signedDelta = gmCommand === "consume_item" ? -rawCount : rawCount;

      await upsertWarehouseItem("10086001", itemId, signedDelta);

      const updates: Record<string, unknown> = { updatedAt: new Date() };
      if (itemId === 1) updates.star = Math.max(0, targetPlayer.star + signedDelta);
      if (itemId === 2) updates.coin = Math.max(0, targetPlayer.coin + signedDelta);
      if (itemId === 3) updates.diamond = Math.max(0, targetPlayer.diamond + signedDelta);
      if (itemId === 4) updates.energy = Math.max(0, targetPlayer.energy + signedDelta);

      await db.update(players).set(updates).where(eq(players.id, targetPlayer.id));

      const itemMeta = ITEM_NAMES[itemId]?.name || `道具#${itemId}`;
      resultMessage = `${
        gmCommand === "consume_item" ? "扣除" : "发放"
      }玩家 ${targetPlayer.nickName}(${targetPlayer.uid}) 道具【${itemMeta}】×${rawCount.toLocaleString()}`;
    }
    // 2. preset_pack (DebugGmPanel._addItemsByList: _e, ye, Te, Me, ve)
    else if (gmCommand === "preset_pack") {
      const packKey = String(payload.packKey || "grad_pack");
      const pack = GM_PRESET_PACKS[packKey] || GM_PRESET_PACKS.grad_pack;
      let coinAdd = 0;
      let diamondAdd = 0;
      let energyAdd = 0;

      for (const item of pack.items) {
        await upsertWarehouseItem("10086001", item.itemId, item.itemCount);
        if (item.itemId === 2) coinAdd += item.itemCount;
        if (item.itemId === 3) diamondAdd += item.itemCount;
        if (item.itemId === 4) energyAdd += item.itemCount;
      }

      await db
        .update(players)
        .set({
          coin: targetPlayer.coin + coinAdd,
          diamond: targetPlayer.diamond + diamondAdd,
          energy: targetPlayer.energy + energyAdd,
          updatedAt: new Date(),
        })
        .where(eq(players.id, targetPlayer.id));

      endpoint = "POST /admin/v2/user_gm_item/add_item (Batch Preset)";
      resultMessage = `成功向 ${targetPlayer.nickName} 批量发放【${pack.name}】共 ${pack.items.length} 种预设道具`;
    }
    // 3. claim_task (DebugGmPanel._addTask: NEW_PLAYER=10051, CLAIM_TASK=10121, MINING_FIELD=10131, TRADE_SHIP=10611, BEACH=10621, End=10591)
    else if (gmCommand === "claim_task") {
      const taskId = Number(payload.taskId || 10611);
      await db
        .update(expeditionTasks)
        .set({ status: "CAN_CLAIM", finishAt: `GM强制完成(taskId=${taskId})` });

      resultMessage = `GM跳过任务指令生效 (taskId=${taskId})：所有远征/贸易船/雷达任务已标记为可领奖状态`;
    }
    // 4. set_gacha_count (DebugGmPanel._setGachaCount)
    else if (gmCommand === "set_gacha_count") {
      const gachaCount = Math.max(0, Number(payload.gachaCount || 100));
      await db
        .update(players)
        .set({ gachaCount, updatedAt: new Date() })
        .where(eq(players.id, targetPlayer.id));
      resultMessage = `已将玩家 ${targetPlayer.nickName} 的孵化屋累计次数修改为 ${gachaCount}`;
    }
    // 5. set_battle_pass_stage (DebugGmPanel._setBattlePassStage)
    else if (gmCommand === "set_battle_pass_stage") {
      const targetStage = Math.min(30, Math.max(1, Number(payload.targetStage || 25)));
      await db
        .update(players)
        .set({
          battlePassStage: targetStage,
          battlePassExp: targetStage * 100,
          updatedAt: new Date(),
        })
        .where(eq(players.id, targetPlayer.id));
      resultMessage = `已将玩家 ${targetPlayer.nickName} 的 BattlePass 赛季战令阶段设为 Stage ${targetStage}/30`;
    }
    // 6. unlock_beach (DebugGmPanel.onBtnQuickBeachUpgradeClick)
    else if (gmCommand === "unlock_beach") {
      const beachLevel = Math.min(38, Math.max(1, Number(payload.beachLevel || 38)));
      await db
        .update(players)
        .set({
          beachLevel,
          prosperity: targetPlayer.prosperity + 1500,
          mrCapacity: 260,
          updatedAt: new Date(),
        })
        .where(eq(players.id, targetPlayer.id));
      resultMessage = `快速解锁并升级黄金沙滩至 Lv.${beachLevel}/38 (GDBeachPopulation满级)`;
    }
    // 7. complete_guide (DebugGmPanel.onBtnCompleteGuideClick)
    else if (gmCommand === "complete_guide") {
      await db
        .update(players)
        .set({ guideCompleted: true, updatedAt: new Date() })
        .where(eq(players.id, targetPlayer.id));
      resultMessage = `已完成玩家 ${targetPlayer.nickName} 全部 GDGuideGroup 新手引导阶段`;
    }
    // 8. remove_user (DebugGmPanel._removeAccountUser -> POST /admin/user/remove with admin_secret)
    else if (gmCommand === "remove_user") {
      endpoint = "POST /admin/user/remove (header: admin_secret)";
      const nextStatus = targetPlayer.status === 0 ? 1 : 0;
      await db
        .update(players)
        .set({ status: nextStatus, updatedAt: new Date() })
        .where(eq(players.id, targetPlayer.id));
      resultMessage = `${
        nextStatus === 1 ? "已冻结/重置" : "已恢复"
      }账号 gameId=688ae3e6c9a7d5abbc4e8afb, uid=${targetPlayer.uid}`;
    } else {
      resultMessage = `GM指令 ${gmCommand} 执行成功`;
    }

    await db.insert(gmAuditLogs).values({
      operatorUid,
      operatorRole,
      targetUid: targetPlayer.uid,
      gmCommand,
      endpoint,
      payloadJson: JSON.stringify(payload),
      resultStatus: "SUCCESS",
      resultMessage,
    });

    return NextResponse.json({
      ok: true,
      gmCommand,
      endpoint,
      message: resultMessage,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: error instanceof Error ? error.message : "GM execution error",
      },
      { status: 500 }
    );
  }
}
