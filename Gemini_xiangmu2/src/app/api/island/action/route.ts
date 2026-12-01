import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  players,
  playerItems,
  mushrooms,
  islandBuildings,
  islandMissions,
  territoryContests,
  riskEvents,
} from "@/db/schema";
import { ensureSeeded } from "@/lib/seed";
import { ITEM_CATALOG } from "@/lib/muguang-domain";
import { eq, and } from "drizzle-orm";

export const dynamic = "force-dynamic";

async function addOrUpdateItem(uid: string, itemId: number, delta: number) {
  const existing = await db
    .select()
    .from(playerItems)
    .where(and(eq(playerItems.uid, uid), eq(playerItems.itemId, itemId)))
    .limit(1);

  const meta = ITEM_CATALOG[itemId] || {
    id: itemId,
    name: `道具#${itemId}`,
    type: "material",
    desc: "海岛物资",
  };

  if (existing.length > 0) {
    const nextCount = Math.max(0, Number(existing[0].count) + delta);
    await db
      .update(playerItems)
      .set({ count: nextCount, updatedAt: new Date() })
      .where(eq(playerItems.id, existing[0].id));
    return nextCount;
  } else if (delta > 0) {
    await db.insert(playerItems).values({
      uid,
      itemId,
      itemName: meta.name,
      itemType: meta.type,
      count: delta,
      description: meta.desc,
    });
    return delta;
  }
  return 0;
}

async function logRiskAction(
  uid: string,
  actionId: string,
  sceneId: string,
  elapsedMs = 1150
) {
  const isRapid = elapsedMs < 800;
  const score = isRapid ? 25 : 5;
  const riskLevel = score >= 50 ? "high" : score >= 25 ? "medium" : "low";
  await db.insert(riskEvents).values({
    uid,
    sessionId: `sess_${uid.slice(-5)}_live`,
    actionId,
    sceneId,
    result: "success",
    elapsedMs,
    score,
    riskLevel,
    hits: isRapid ? ["rapidActionMs (<800ms)"] : ["normal_behavior"],
  });
}

export async function POST(request: NextRequest) {
  try {
    await ensureSeeded();
    const body = await request.json();
    const uid = body.uid || "u_muguang_10001";
    const proto = body.proto as string;

    const [player] = await db
      .select()
      .from(players)
      .where(eq(players.uid, uid))
      .limit(1);

    if (!player) {
      return NextResponse.json(
        { err_code: 404, err_msg: "Player not found" },
        { status: 404 }
      );
    }

    // 1. 建筑金币收获: C2LS_CollectProductionBuilding
    if (proto === "CollectProductionBuilding") {
      const buildingId = body.buildingId ? Number(body.buildingId) : null;
      const allBlds = await db
        .select()
        .from(islandBuildings)
        .where(eq(islandBuildings.uid, uid));

      let totalCollected = 0;
      for (const b of allBlds) {
        if (!b.unlocked) continue;
        if (buildingId && b.buildingId !== buildingId) continue;
        const reward = Math.max(b.unclaimedCoin, b.incomePerMin * 3);
        totalCollected += reward;
        await db
          .update(islandBuildings)
          .set({
            unclaimedCoin: b.incomePerMin * 2,
            lastCollectAt: new Date(),
          })
          .where(eq(islandBuildings.id, b.id));
      }

      const nextCoin = Number(player.coin) + totalCollected;
      await db
        .update(players)
        .set({ coin: nextCoin, updatedAt: new Date() })
        .where(eq(players.uid, uid));

      await logRiskAction(uid, "production_building_collect", "main_island", 1120);

      return NextResponse.json({
        err_code: 0,
        ackProto: "LS2C_CollectProductionBuilding_Ack",
        message: `收获成功！共获得 +${totalCollected.toLocaleString()} 菇菇币`,
        data: { totalCollected, coin: nextCoin },
      });
    }

    // 2. 建筑升级 / 地块扩建: C2LS_ProductionBuildingLevelUp / C2LS_ExpandMapTile
    if (proto === "ProductionBuildingLevelUp" || proto === "ExpandMapTile") {
      const buildingId = Number(body.buildingId || 2010);
      const [bld] = await db
        .select()
        .from(islandBuildings)
        .where(
          and(
            eq(islandBuildings.uid, uid),
            eq(islandBuildings.buildingId, buildingId)
          )
        )
        .limit(1);

      if (!bld) {
        return NextResponse.json(
          { err_code: 400, err_msg: "目标建筑不存在" },
          { status: 400 }
        );
      }

      if (Number(player.coin) < bld.upgradeCostCoin) {
        return NextResponse.json(
          { err_code: 400, err_msg: `菇菇币不足，需要 ${bld.upgradeCostCoin}` },
          { status: 400 }
        );
      }

      const wasLocked = !bld.unlocked;
      const nextLevel = wasLocked ? bld.level : bld.level + 1;
      const nextIncome = bld.incomePerMin + 55;
      const prosperityGain = wasLocked ? bld.prosperityAdd : 85;

      await db
        .update(islandBuildings)
        .set({
          unlocked: true,
          level: nextLevel,
          incomePerMin: nextIncome,
          unclaimedCoin: bld.unclaimedCoin + nextIncome * 2,
          prosperityAdd: bld.prosperityAdd + prosperityGain,
          upgradeCostCoin: Math.round(bld.upgradeCostCoin * 1.35),
          upgradeCostWood: Math.round(bld.upgradeCostWood * 1.25),
          workerName:
            wasLocked && bld.workerName === "未扩建解锁"
              ? "待委派"
              : bld.workerName,
        })
        .where(eq(islandBuildings.id, bld.id));

      await db
        .update(players)
        .set({
          coin: Number(player.coin) - bld.upgradeCostCoin,
          wood: Math.max(0, player.wood - bld.upgradeCostWood),
          prosperity: player.prosperity + prosperityGain,
          exp: player.exp + 120,
          updatedAt: new Date(),
        })
        .where(eq(players.uid, uid));

      return NextResponse.json({
        err_code: 0,
        ackProto: wasLocked
          ? "LS2C_ExpandMapTile_Ack"
          : "LS2C_ProductionBuildingLevelUp_Ack",
        message: wasLocked
          ? `成功扩建解锁【${bld.name}】，海岛繁荣度 +${prosperityGain}！`
          : `【${bld.name}】升至 Lv.${nextLevel}，产能提升至 ${nextIncome}/分，繁荣度 +${prosperityGain}！`,
      });
    }

    // 3. 打工菇上下阵委派: C2LS_MushroomUpDownProductionBuilding
    if (proto === "MushroomUpDownProductionBuilding") {
      const { buildingId, mushroomUid } = body;
      const [bld] = await db
        .select()
        .from(islandBuildings)
        .where(
          and(
            eq(islandBuildings.uid, uid),
            eq(islandBuildings.buildingId, Number(buildingId))
          )
        )
        .limit(1);
      const [mr] = await db
        .select()
        .from(mushrooms)
        .where(
          and(eq(mushrooms.uid, uid), eq(mushrooms.mushroomUid, mushroomUid))
        )
        .limit(1);

      if (!bld || !mr) {
        return NextResponse.json(
          { err_code: 400, err_msg: "建筑或蘑菇不存在" },
          { status: 400 }
        );
      }

      await db
        .update(islandBuildings)
        .set({
          workerMushroomUid: mr.mushroomUid,
          workerName: mr.name,
          incomePerMin: bld.incomePerMin + 40,
        })
        .where(eq(islandBuildings.id, bld.id));

      await db
        .update(mushrooms)
        .set({ workState: "Building", buildingSlot: bld.buildingId })
        .where(eq(mushrooms.id, mr.id));

      return NextResponse.json({
        err_code: 0,
        ackProto: "LS2C_MushroomUpDownProductionBuilding_Ack",
        message: `已委派【${mr.name}】入驻【${bld.name}】，产出效率额外 +40/分！`,
      });
    }

    // 4. 露珠孵化抽卡: C2LS_MushroomGachaDraw
    if (proto === "MushroomGachaDraw") {
      const drawCount = Number(body.count || 1);
      const dewCost = drawCount * 10;

      const [dewItem] = await db
        .select()
        .from(playerItems)
        .where(and(eq(playerItems.uid, uid), eq(playerItems.itemId, 4006)))
        .limit(1);

      const currentDew = dewItem ? Number(dewItem.count) : 0;
      if (currentDew < dewCost) {
        return NextResponse.json(
          {
            err_code: 400,
            err_msg: `孵化露珠 (4006) 不足！当前 ${currentDew}，需要 ${dewCost}（可在GM面板一键发放）`,
          },
          { status: 400 }
        );
      }

      await addOrUpdateItem(uid, 4006, -dewCost);

      const pool = [
        {
          configId: 130080,
          name: "国色·小乔菇",
          rare: "UR",
          jobType: "Hero",
          baseScore: 2850,
          fetter: "三国名将录",
          skills: ["红颜天香：沙滩搬运速度+28%", "江东乔影：建筑金币收益+20%"],
        },
        {
          configId: 150080,
          name: "闭月·貂蝉菇",
          rare: "UR",
          jobType: "Hero",
          baseScore: 2790,
          fetter: "三国名将录",
          skills: ["闭月倾城：敌方搬运速度降低22%", "月华流转：培育升品概率+15%"],
        },
        {
          configId: 140080,
          name: "虎痴·许褚菇",
          rare: "SSR",
          jobType: "Power",
          baseScore: 2350,
          fetter: "三国名将录",
          skills: ["裸衣斗虎：沙滩单次搬运力量+45"],
        },
        {
          configId: 10010,
          name: "星辉·陆地菇",
          rare: "SSR",
          jobType: "Land",
          baseScore: 1880,
          fetter: "暮光森友会",
          skills: ["沃土滋养：农田收益+18%"],
        },
        {
          configId: 10040,
          name: "潮汐·船长菇",
          rare: "SSR",
          jobType: "Ship",
          baseScore: 2050,
          fetter: "深海探险家",
          skills: ["乘风破浪：贸易船远航时间缩短20%"],
        },
      ];

      const hatchedNames: string[] = [];
      let maxNewScore = player.mrMaxScore;

      for (let i = 0; i < drawCount; i++) {
        const template = pool[(player.gachaCount + i) % pool.length];
        const score = template.baseScore + Math.floor(Math.random() * 260);
        if (score > maxNewScore) maxNewScore = score;
        const newUid = `mr_${Date.now()}_${i}`;
        await db.insert(mushrooms).values({
          mushroomUid: newUid,
          uid,
          configId: template.configId,
          name: template.name,
          rare: template.rare,
          level: 1,
          star: template.rare === "UR" ? 3 : 2,
          score,
          jobType: template.jobType,
          workState: "Idle",
          buildingSlot: 0,
          tiredState: 1,
          skills: template.skills,
          fetterGroup: template.fetter,
        });
        hatchedNames.push(`${template.rare}·${template.name}(评分${score})`);
      }

      await db
        .update(players)
        .set({
          gachaCount: player.gachaCount + drawCount,
          mrMaxScore: maxNewScore,
          star: player.star + drawCount * 2,
          updatedAt: new Date(),
        })
        .where(eq(players.uid, uid));

      return NextResponse.json({
        err_code: 0,
        ackProto: "LS2C_MushroomGachaDraw_Ack",
        message: `孵化成功（消耗 ${dewCost} 露珠）！获得：${hatchedNames.join("、")}`,
        data: { hatchedNames },
      });
    }

    // 5. 双亲培育 / 升星变异: C2LS_Cultivate
    if (proto === "Cultivate") {
      const { mushroomUid } = body;
      const [targetMr] = await db
        .select()
        .from(mushrooms)
        .where(
          and(eq(mushrooms.uid, uid), eq(mushrooms.mushroomUid, mushroomUid))
        )
        .limit(1);

      if (!targetMr) {
        return NextResponse.json(
          { err_code: 400, err_msg: "请选择要培育的菇菇" },
          { status: 400 }
        );
      }

      await addOrUpdateItem(uid, 502, -1);

      const nextStar = Math.min(5, targetMr.star + 1);
      const nextLevel = targetMr.level + 2;
      const nextScore = targetMr.score + 380;
      const nextRare =
        targetMr.rare === "SR"
          ? "SSR"
          : targetMr.rare === "SSR" && nextStar >= 4
            ? "UR"
            : targetMr.rare;
      const mutatedSkill = "基因觉醒(Mutate)：全场景搬运与产能效率+15%";
      const updatedSkills = targetMr.skills.includes(mutatedSkill)
        ? targetMr.skills
        : [...targetMr.skills, mutatedSkill];

      await db
        .update(mushrooms)
        .set({
          star: nextStar,
          level: nextLevel,
          score: nextScore,
          rare: nextRare,
          skills: updatedSkills,
        })
        .where(eq(mushrooms.id, targetMr.id));

      await db
        .update(players)
        .set({
          mrMaxScore: Math.max(player.mrMaxScore, nextScore),
          star: player.star + 3,
          updatedAt: new Date(),
        })
        .where(eq(players.uid, uid));

      await logRiskAction(uid, "mushroom_upgrade", "cultivate_room", 1350);

      return NextResponse.json({
        err_code: 0,
        ackProto: "LS2C_Cultivate_Ack",
        message: `培育触发【基因变异 Mutate & 升品】！【${targetMr.name}】升至 ${nextRare} ★${nextStar} Lv.${nextLevel}，评分飙升至 ${nextScore}！`,
      });
    }

    // 6. 港口贸易船 / 居民订单 / 雷达派遣 / 远征领奖
    if (proto === "MissionOperate") {
      const missionId = Number(body.missionId);
      const [mission] = await db
        .select()
        .from(islandMissions)
        .where(
          and(eq(islandMissions.id, missionId), eq(islandMissions.uid, uid))
        )
        .limit(1);

      if (!mission) {
        return NextResponse.json(
          { err_code: 400, err_msg: "订单或任务不存在" },
          { status: 400 }
        );
      }

      await db
        .update(islandMissions)
        .set({
          status: "claimed",
          progress: mission.targetProgress,
          updatedAt: new Date(),
        })
        .where(eq(islandMissions.id, mission.id));

      await addOrUpdateItem(uid, mission.rewardItemId, mission.rewardItemCount);

      await db
        .update(players)
        .set({
          coin: Number(player.coin) + mission.rewardCoin,
          diamond: player.diamond + mission.rewardDiamond,
          exp: player.exp + 200,
          updatedAt: new Date(),
        })
        .where(eq(players.uid, uid));

      await logRiskAction(uid, "ship_claim_reward", "port_radar", 1250);

      // 自动生成下一轮新订单保持可重复体验
      await db
        .update(islandMissions)
        .set({
          status: "ready",
          progress: 100,
          rewardCoin: Math.round(mission.rewardCoin * 1.15),
          updatedAt: new Date(),
        })
        .where(eq(islandMissions.id, mission.id));

      const rewardItemName =
        ITEM_CATALOG[mission.rewardItemId]?.name ||
        `道具#${mission.rewardItemId}`;

      return NextResponse.json({
        err_code: 0,
        ackProto: "LS2C_ClaimMissionReward_Ack",
        message: `完成【${mission.title}】！获得菇菇币 +${mission.rewardCoin.toLocaleString()}、钻石 +${mission.rewardDiamond}、${rewardItemName} ×${mission.rewardItemCount}`,
      });
    }

    // 7. 沙滩夺宝与战术卡操作: BoxUpgradeBeach / BoxUseBeachItem
    if (proto === "BeachOperate") {
      const subAction = body.subAction || "upgrade";

      if (subAction === "upgrade") {
        await addOrUpdateItem(uid, 4001, -50);
        const nextBeachLvl = player.beachLevel + 1;
        await db
          .update(players)
          .set({
            beachLevel: nextBeachLvl,
            prosperity: player.prosperity + 120,
            mrCapacity: player.mrCapacity + 2,
            updatedAt: new Date(),
          })
          .where(eq(players.uid, uid));

        return NextResponse.json({
          err_code: 0,
          ackProto: "LS2C_C2LS_UpgradeBeach_Ack",
          message: `暮光沙滩升级至 Lv.${nextBeachLvl}！菇菇人口上限 +2，繁荣度 +120`,
        });
      }

      if (subAction === "use_card") {
        const cardItemId = Number(body.cardItemId || 303);
        await addOrUpdateItem(uid, cardItemId, -1);
        const cardName = ITEM_CATALOG[cardItemId]?.name || "沙滩战术卡";

        const [ownTeam] = await db
          .select()
          .from(territoryContests)
          .where(eq(territoryContests.isOwnTeam, true))
          .limit(1);

        if (ownTeam) {
          await db
            .update(territoryContests)
            .set({
              accumulatedScore: ownTeam.accumulatedScore + 850,
              carryResourceCount: ownTeam.carryResourceCount + 45,
              attackPower: ownTeam.attackPower + 320,
              updatedAt: new Date(),
            })
            .where(eq(territoryContests.id, ownTeam.id));
        }

        await db
          .update(players)
          .set({
            coin: Number(player.coin) + 8500,
            waterCoin: player.waterCoin + 120,
            updatedAt: new Date(),
          })
          .where(eq(players.uid, uid));

        await logRiskAction(uid, "beach_claim_reward", "beach_box", 1080);

        return NextResponse.json({
          err_code: 0,
          ackProto: "LS2C_UseBeachItem_Ack",
          message: `成功打出【${cardName}】！小队争夺战积分 +850、搬运宝箱 +45、菇菇币 +8,500！`,
        });
      }
    }

    // 8. 每日签到: C2LS_SignIn
    if (proto === "SignIn") {
      const nextDays = player.signInDays + 1;
      await addOrUpdateItem(uid, 4006, 20);
      await db
        .update(players)
        .set({
          signInDays: nextDays,
          signedToday: true,
          diamond: player.diamond + 150,
          coin: Number(player.coin) + 15000,
          updatedAt: new Date(),
        })
        .where(eq(players.uid, uid));

      return NextResponse.json({
        err_code: 0,
        ackProto: "LS2C_SignIn_Ack",
        message: `累计第 ${nextDays} 天签到成功！获得钻石 +150、孵化露珠 ×20、菇菇币 +15,000`,
      });
    }

    return NextResponse.json(
      { err_code: 400, err_msg: `未知协议动作: ${proto}` },
      { status: 400 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        err_code: 500,
        err_msg: error instanceof Error ? error.message : "Action failed",
      },
      { status: 500 }
    );
  }
}
