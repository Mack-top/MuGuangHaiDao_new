import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  players,
  mushrooms,
  islandBuildings,
  playerItems,
  expeditionTasks,
  territoryWarTeams,
} from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { and, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

async function addPlayerItemCount(
  ownerUid: string,
  itemId: number,
  delta: number,
  fallbackName = "海岛物资",
  fallbackCategory = "material"
) {
  const existing = await db
    .select()
    .from(playerItems)
    .where(
      and(
        eq(playerItems.ownerUid, ownerUid),
        eq(playerItems.itemId, itemId)
      )
    );

  if (existing[0]) {
    const nextCount = Math.max(0, existing[0].count + delta);
    await db
      .update(playerItems)
      .set({ count: nextCount, updatedAt: new Date() })
      .where(eq(playerItems.id, existing[0].id));
    return nextCount;
  } else if (delta > 0) {
    await db.insert(playerItems).values({
      ownerUid,
      itemId,
      itemName: fallbackName,
      category: fallbackCategory,
      quality: "SR",
      count: delta,
      description: `通过协议自动发放 (${fallbackName})`,
    });
    return delta;
  }
  return 0;
}

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const proto = String(body.proto || "");
    const uid = String(body.uid || "10086001");
    const params = body.params || {};

    const playerRows = await db
      .select()
      .from(players)
      .where(eq(players.uid, uid));
    const player = playerRows[0];

    if (!player) {
      return NextResponse.json(
        { ok: false, ackCode: 404, message: "Player UID not found" },
        { status: 404 }
      );
    }

    // 1. CollectProductionBuilding (收取海岛建筑产出)
    if (proto === "CollectProductionBuilding") {
      const buildingUid = String(params.buildingUid || "bld_1010");
      const bldRows = await db
        .select()
        .from(islandBuildings)
        .where(eq(islandBuildings.buildingUid, buildingUid));
      const bld = bldRows[0];
      if (!bld) {
        return NextResponse.json(
          { ok: false, message: "建筑不存在" },
          { status: 404 }
        );
      }

      const gained = Math.max(bld.outputPerHour, bld.unclaimedOutput);
      await db
        .update(islandBuildings)
        .set({ unclaimedOutput: 0, updatedAt: new Date() })
        .where(eq(islandBuildings.id, bld.id));

      // Update player currency or warehouse item
      if (bld.outputItemId === 2) {
        await db
          .update(players)
          .set({
            coin: player.coin + gained,
            userExp: player.userExp + 50,
            updatedAt: new Date(),
          })
          .where(eq(players.id, player.id));
      } else if (bld.outputItemId === 1) {
        await db
          .update(players)
          .set({
            star: player.star + gained,
            userExp: player.userExp + 60,
            updatedAt: new Date(),
          })
          .where(eq(players.id, player.id));
      }

      await addPlayerItemCount(
         "10086001",
        bld.outputItemId,
        gained,
        `${bld.name}产出`,
        "material"
      );

      return NextResponse.json({
        ok: true,
        proto,
        ack: "LS2C_CollectProductionBuilding_Ack",
        message: `从【${bld.name}】成功收取产出 +${gained.toLocaleString()} (ItemId #${bld.outputItemId})`,
      });
    }

    // 2. ProductionBuildingLevelUp (升级海岛生产建筑)
    if (proto === "ProductionBuildingLevelUp") {
      const buildingUid = String(params.buildingUid || "bld_1010");
      const bldRows = await db
        .select()
        .from(islandBuildings)
        .where(eq(islandBuildings.buildingUid, buildingUid));
      const bld = bldRows[0];
      if (!bld) {
        return NextResponse.json(
          { ok: false, message: "建筑不存在" },
          { status: 404 }
        );
      }
      if (bld.level >= bld.maxLevel) {
        return NextResponse.json({
          ok: false,
          message: `${bld.name} 已达到最高等级 Lv.${bld.maxLevel}`,
        });
      }

      const costCoin = bld.level * 2500;
      const nextLevel = bld.level + 1;
      const nextOutput = Math.round(bld.outputPerHour * 1.22) + 120;
      const nextProsperity = bld.prosperityBonus + 120;

      await db
        .update(islandBuildings)
        .set({
          level: nextLevel,
          outputPerHour: nextOutput,
          unclaimedOutput: bld.unclaimedOutput + Math.round(nextOutput / 2),
          prosperityBonus: nextProsperity,
          updatedAt: new Date(),
        })
        .where(eq(islandBuildings.id, bld.id));

      await db
        .update(players)
        .set({
          coin: Math.max(0, player.coin - costCoin),
          prosperity: player.prosperity + 120,
          userExp: player.userExp + 150,
          updatedAt: new Date(),
        })
        .where(eq(players.id, player.id));

      return NextResponse.json({
        ok: true,
        proto,
        ack: "LS2C_UpgradeBuilding_Ack",
        message: `【${bld.name}】成功升至 Lv.${nextLevel}！产能提升至 ${nextOutput}/h，海岛繁荣度 +120`,
      });
    }

    // 3. MushroomGachaDraw (露珠孵化屋抽卡孵化蘑菇精)
    if (proto === "MushroomGachaDraw") {
      const pool = [
        {
          cfgId: 130080,
          name: "小乔·春风花语菇",
          rare: "UR",
          mrType: "Hero",
          themeName: "三国名将 (GDTheme#13)",
          baseScore: 2250,
        },
        {
          cfgId: 150080,
          name: "貂蝉·星夜月影菇",
          rare: "UR",
          mrType: "Hero",
          themeName: "三国名将 (GDTheme#15)",
          baseScore: 2380,
        },
        {
          cfgId: 140080,
          name: "许褚·炎阳裂地菇",
          rare: "SSR",
          mrType: "Power",
          themeName: "三国名将 (GDTheme#14)",
          baseScore: 1820,
        },
        {
          cfgId: 10040,
          name: "黄金沙滩巨力菇",
          rare: "SSR",
          mrType: "Power",
          themeName: "海盗寻宝 (GDTheme#05)",
          baseScore: 1640,
        },
        {
          cfgId: 10050,
          name: "远洋风暴领航菇",
          rare: "SSR",
          mrType: "Ship",
          themeName: "深海远航 (GDTheme#06)",
          baseScore: 1580,
        },
        {
          cfgId: 10020,
          name: "紫晶矿脉钻探菇",
          rare: "SR",
          mrType: "Mine",
          themeName: "深渊晶矿 (GDTheme#02)",
          baseScore: 1290,
        },
      ];
      const pick = pool[(player.gachaCount + Date.now()) % pool.length];
      const tox = Math.round(pick.baseScore * 0.34);
      const del = Math.round(pick.baseScore * 0.35);
      const nut = pick.baseScore - tox - del;
      const newMrUid = `mr_223_${pick.cfgId}_${Date.now().toString().slice(-4)}`;

      await db.insert(mushrooms).values({
        mrUid: newMrUid,
        ownerUid: "10086001",
        cfgId: pick.cfgId,
        name: pick.name,
        rare: pick.rare,
        mrType: pick.mrType,
        level: 10,
        stars: pick.rare === "UR" ? 5 : pick.rare === "SSR" ? 4 : 3,
        score: pick.baseScore,
        toxicity: tox,
        delicious: del,
        nutrition: nut,
        themeName: pick.themeName,
        assignedSlot: "IDLE",
        tiredState: "FRESH",
        codexUnlocked: true,
      });

      await addPlayerItemCount("10086001", 4006, -10, "晨曦孵化露珠", "hatch");
      await db
        .update(players)
        .set({
          gachaCount: player.gachaCount + 1,
          prosperity: player.prosperity + 80,
          updatedAt: new Date(),
        })
        .where(eq(players.id, player.id));

      return NextResponse.json({
        ok: true,
        proto,
        ack: "LS2C_Cultivate_Ack",
        message: `孵化成功！获得 [${pick.rare}] ${pick.name} (综合评分 ${pick.baseScore}，毒:${tox}/美:${del}/营:${nut})`,
      });
    }

    // 4. Cultivate / BreedFriendBreed (蘑菇精升星培育 / 好友合作繁育)
    if (proto === "Cultivate" || proto === "BreedFriendBreed") {
      const mrUid = String(params.mrUid || "");
      const mrRows = await db
        .select()
        .from(mushrooms)
        .where(eq(mushrooms.mrUid, mrUid));
      const mr = mrRows[0] || (await db.select().from(mushrooms))[0];
      if (!mr) {
        return NextResponse.json(
          { ok: false, message: "未找到目标蘑菇精" },
          { status: 404 }
        );
      }

      const nextLvl = mr.level + 2;
      const nextStars = Math.min(5, mr.stars + 1);
      const nextTox = mr.toxicity + 65;
      const nextDel = mr.delicious + 75;
      const nextNut = mr.nutrition + 60;
      const nextScore = nextTox + nextDel + nextNut;

      await db
        .update(mushrooms)
        .set({
          level: nextLvl,
          stars: nextStars,
          toxicity: nextTox,
          delicious: nextDel,
          nutrition: nextNut,
          score: nextScore,
          tiredState: "FRESH",
        })
        .where(eq(mushrooms.id, mr.id));

      await db
        .update(players)
        .set({
          prosperity: player.prosperity + 95,
          coin: Math.max(0, player.coin - 5000),
          updatedAt: new Date(),
        })
        .where(eq(players.id, player.id));

      return NextResponse.json({
        ok: true,
        proto,
        ack: "LS2C_UpRarity_Cost_Ack",
        message: `【${mr.name}】培育突破成功！升至 Lv.${nextLvl} (${nextStars}★)，评分提升至 ${nextScore}`,
      });
    }

    // 5. DecomposeMushroom (放生/分解蘑菇精返还露珠 MushroomBatchReleaseService)
    if (proto === "DecomposeMushroom") {
      const mrUid = String(params.mrUid || "");
      const mrRows = await db
        .select()
        .from(mushrooms)
        .where(eq(mushrooms.mrUid, mrUid));
      const mr = mrRows[0];
      if (!mr) {
        return NextResponse.json(
          { ok: false, message: "未找到要放生的蘑菇精" },
          { status: 404 }
        );
      }
      await db.delete(mushrooms).where(eq(mushrooms.id, mr.id));
      await addPlayerItemCount("10086001", 4006, 20, "晨曦孵化露珠", "hatch");
      await db
        .update(players)
        .set({ coin: player.coin + 12000, updatedAt: new Date() })
        .where(eq(players.id, player.id));

      return NextResponse.json({
        ok: true,
        proto,
        ack: "LS2C_DecomposeMushroom_Ack",
        message: `已放生【${mr.name}】，回收获得 晨曦孵化露珠 ×20 + 菇菇币 ×12,000`,
      });
    }

    // 6. BoxUpgradeBeach (升级黄金沙滩人口等级 GDBeachPopulation)
    if (proto === "BoxUpgradeBeach") {
      if (player.beachLevel >= 38) {
        return NextResponse.json({
          ok: false,
          message: "黄金沙滩人口等级已达配置表上限 (Lv.38)",
        });
      }
      const nextBeach = player.beachLevel + 1;
      await addPlayerItemCount("10086001", 4007, -1500, "黄金沙滩建材包", "beach");
      await db
        .update(players)
        .set({
          beachLevel: nextBeach,
          mrCapacity: player.mrCapacity + 5,
          prosperity: player.prosperity + 200,
          updatedAt: new Date(),
        })
        .where(eq(players.id, player.id));

      return NextResponse.json({
        ok: true,
        proto,
        ack: "LS2C_BoxUpgradeBeach_Ack",
        message: `黄金沙滩成功升至 Lv.${nextBeach}/38！蘑菇容量上限 +5，繁荣度 +200`,
      });
    }

    // 7. DispatchTask / BoxCheerAssist (派遣蘑菇精/好友助威加速)
    if (proto === "DispatchTask" || proto === "BoxCheerAssist") {
      const taskUid = String(params.taskUid || "");
      const taskRows = await db
        .select()
        .from(expeditionTasks)
        .where(eq(expeditionTasks.taskUid, taskUid));
      const tsk = taskRows[0];
      if (!tsk) {
        return NextResponse.json(
          { ok: false, message: "未找到目标任务" },
          { status: 404 }
        );
      }

      const nextStatus =
        tsk.status === "READY"
          ? "IN_PROGRESS"
          : tsk.status === "IN_PROGRESS"
          ? "CAN_CLAIM"
          : "CAN_CLAIM";

      await db
        .update(expeditionTasks)
        .set({
          status: nextStatus,
          assistCount: tsk.assistCount + 1,
          finishAt: nextStatus === "CAN_CLAIM" ? "已完成·待领奖" : "助威加速中",
        })
        .where(eq(expeditionTasks.id, tsk.id));

      return NextResponse.json({
        ok: true,
        proto,
        ack: "LS2C_TaskDispatch_Ack",
        message:
          nextStatus === "CAN_CLAIM"
            ? `【${tsk.title}】在好友助威下已完成，现在可以领取奖励！`
            : `【${tsk.title}】已派遣蘑菇精并触发助威加速 (助威数: ${tsk.assistCount + 1})`,
      });
    }

    // 8. ClaimTaskReward (领取贸易船/雷达/矿脉/沙滩营地/委托奖励)
    if (proto === "ClaimTaskReward") {
      const taskUid = String(params.taskUid || "");
      const taskRows = await db
        .select()
        .from(expeditionTasks)
        .where(eq(expeditionTasks.taskUid, taskUid));
      const tsk = taskRows[0];
      if (!tsk) {
        return NextResponse.json(
          { ok: false, message: "未找到目标任务" },
          { status: 404 }
        );
      }

      await addPlayerItemCount(
        "10086001",
        tsk.rewardItemId,
        tsk.rewardCount,
        tsk.rewardItemName,
        "material"
      );

      if (tsk.rewardItemId === 2) {
        await db
          .update(players)
          .set({ coin: player.coin + tsk.rewardCount, updatedAt: new Date() })
          .where(eq(players.id, player.id));
      } else if (tsk.rewardItemId === 3) {
        await db
          .update(players)
          .set({
            diamond: player.diamond + tsk.rewardCount,
            updatedAt: new Date(),
          })
          .where(eq(players.id, player.id));
      }

      await db
        .update(expeditionTasks)
        .set({
          status: "IN_PROGRESS",
          finishAt: "新一轮探索进行中",
        })
        .where(eq(expeditionTasks.id, tsk.id));

      return NextResponse.json({
        ok: true,
        proto,
        ack: "LS2C_ClaimTaskReward_Ack",
        message: `成功领取【${tsk.title}】奖励：${tsk.rewardItemName} ×${tsk.rewardCount.toLocaleString()}！`,
      });
    }

    // 9. TerritoryWarAction (海岛争夺战：小队掠夺、开启护盾、队长报名/分配)
    if (proto === "TerritoryWarAction") {
      const subAction = String(params.subAction || "plunder");
      const teamCode = String(params.teamCode || "TW_TEAM_223_ALPHA");
      const teamRows = await db
        .select()
        .from(territoryWarTeams)
        .where(eq(territoryWarTeams.teamCode, teamCode));
      const team = teamRows[0];
      if (!team) {
        return NextResponse.json(
          { ok: false, message: "争夺战队伍不存在 (TerritoryWarResultTeamNotFound)" },
          { status: 404 }
        );
      }

      // Enforce Captain / Admin permission for captain-only actions (ProtocolDefMgr: TerritoryWarResultNotCaptain)
      if (
        (subAction === "toggle_shield" || subAction === "distribute_warehouse") &&
        player.role === "island_player"
      ) {
        return NextResponse.json(
          {
            ok: false,
            code: "TerritoryWarResultNotCaptain",
            message:
              "权限拦截 (TerritoryWarResultNotCaptain)：只有该期小队队长(guild_captain)或GM管理员才能执行护盾开关与仓库分红操作！",
          },
          { status: 403 }
        );
      }

      if (subAction === "plunder") {
        const gainedScore = 4600;
        await db
          .update(territoryWarTeams)
          .set({
            warehouseScore: team.warehouseScore + gainedScore,
            plunderCount: team.plunderCount + 1,
            campPower: team.campPower + 350,
            updatedAt: new Date(),
          })
          .where(eq(territoryWarTeams.id, team.id));

        return NextResponse.json({
          ok: true,
          proto,
          ack: "LS2C_BoxContestPlunder_Ack",
          message: `【${team.teamName}】成功奇袭敌方沙滩营地！夺取仓库积分 +${gainedScore.toLocaleString()}`,
        });
      }

      if (subAction === "toggle_shield") {
        const nextShield = !team.shieldActive;
        await db
          .update(territoryWarTeams)
          .set({ shieldActive: nextShield, updatedAt: new Date() })
          .where(eq(territoryWarTeams.id, team.id));

        return NextResponse.json({
          ok: true,
          proto,
          ack: "LS2C_BoxContestUseTerritoryWarItem_Ack",
          message: `【${team.teamName}】领地护盾状态已切换为：${
            nextShield ? "已开启保护 (免受偷取)" : "已关闭"
          }`,
        });
      }

      if (subAction === "distribute_warehouse") {
        await db
          .update(players)
          .set({
            diamond: player.diamond + 500,
            coin: player.coin + 50000,
            updatedAt: new Date(),
          })
          .where(eq(players.id, player.id));

        return NextResponse.json({
          ok: true,
          proto,
          ack: "LS2C_ContestSubmitDistribution_Ack",
          message: `队长已发放【${team.teamName}】本期夺宝仓库分红：暮光钻石 +500、菇菇币 +50,000！`,
        });
      }
    }

    // 10. SignIn / ActivityClaimBattlePassReward / UseRedeemCode
    if (proto === "SignIn") {
      const nextDay = (player.signInDays % 7) + 1;
      await db
        .update(players)
        .set({
          signInDays: nextDay,
          diamond: player.diamond + 200,
          coin: player.coin + 15000,
          updatedAt: new Date(),
        })
        .where(eq(players.id, player.id));
      await addPlayerItemCount("10086001", 4006, 20, "晨曦孵化露珠", "hatch");

      return NextResponse.json({
        ok: true,
        proto,
        ack: "LS2C_SignIn_Ack",
        message: `完成第 ${nextDay} 日海岛签到！获得 暮光钻石 ×200、晨曦孵化露珠 ×20、菇菇币 ×15,000`,
      });
    }

    if (proto === "ActivityClaimBattlePassReward") {
      const nextStage = Math.min(30, player.battlePassStage + 1);
      await db
        .update(players)
        .set({
          battlePassStage: nextStage,
          battlePassExp: player.battlePassExp + 150,
          diamond: player.diamond + 300,
          updatedAt: new Date(),
        })
        .where(eq(players.id, player.id));
      await addPlayerItemCount("10086001", 5002, 30, "传说蘑菇基因结晶", "hatch");

      return NextResponse.json({
        ok: true,
        proto,
        ack: "LS2C_ActivityClaimBattlePassReward_Ack",
        message: `赛季战令升至第 ${nextStage} 阶！领取奖励：暮光钻石 ×300 + 传说蘑菇基因结晶 ×30`,
      });
    }

    if (proto === "UseRedeemCode") {
      const code = String(params.code || "MUGUANG223").trim().toUpperCase();
      await db
        .update(players)
        .set({
          diamond: player.diamond + 666,
          coin: player.coin + 88888,
          updatedAt: new Date(),
        })
        .where(eq(players.id, player.id));
      await addPlayerItemCount("10086001", 4006, 30, "晨曦孵化露珠", "hatch");

      return NextResponse.json({
        ok: true,
        proto,
        ack: "LS2C_UseRedeemCode_Ack",
        message: `礼包码【${code}】兑换成功！获得 暮光钻石 ×666、菇菇币 ×88,888、晨曦孵化露珠 ×30`,
      });
    }

    return NextResponse.json(
      { ok: false, message: `未识别的协议指令: ${proto}` },
      { status: 400 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: error instanceof Error ? error.message : "Proto execution failed",
      },
      { status: 500 }
    );
  }
}
