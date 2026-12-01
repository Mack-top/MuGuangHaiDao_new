import {
  pgTable,
  serial,
  text,
  integer,
  bigint,
  boolean,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";

/**
 * 1. 玩家主数据表 (对应 PlayerData.ts + AccountData.ts + LoginApi.ts)
 */
export const players = pgTable("players", {
  id: serial("id").primaryKey(),
  uid: text("uid").notNull().unique(),
  openId: text("open_id").notNull(),
  nickName: text("nick_name").notNull(),
  avatar: text("avatar").notNull().default(""),
  gender: integer("gender").notNull().default(0),
  level: integer("level").notNull().default(1),
  exp: integer("exp").notNull().default(0),
  coin: bigint("coin", { mode: "number" }).notNull().default(50000),
  diamond: integer("diamond").notNull().default(300),
  star: integer("star").notNull().default(12),
  waterCoin: integer("water_coin").notNull().default(500),
  wood: integer("wood").notNull().default(1200),
  prosperity: integer("prosperity").notNull().default(350),
  mrCapacity: integer("mr_capacity").notNull().default(20),
  mrMaxScore: integer("mr_max_score").notNull().default(1850),
  beachLevel: integer("beach_level").notNull().default(5),
  gachaCount: integer("gacha_count").notNull().default(0),
  battlePassStage: integer("battle_pass_stage").notNull().default(3),
  signInDays: integer("sign_in_days").notNull().default(3),
  signedToday: boolean("signed_today").notNull().default(false),
  vipStatus: integer("vip_status").notNull().default(1), // LocalEnum.VIPCardStatus: 0 Inactive, 1 ActiveClaim, 2 ActiveRenew
  env: text("env").notNull().default("onlineWx"), // EnvConf.ENV
  token: text("token").notNull().default(""),
  tokenExpireMs: bigint("token_expire_ms", { mode: "number" }).notNull().default(0),
  guideCompleted: boolean("guide_completed").notNull().default(false),
  role: text("role").notNull().default("super_admin"), // super_admin | gm_operator | auditor | player
  riskScore: integer("risk_score").notNull().default(5),
  riskLevel: text("risk_level").notNull().default("low"), // low | medium | high
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

/**
 * 2. 玩家背包道具表 (对应 PlayerData._items + LocalEnum.ItemId + GDItem)
 */
export const playerItems = pgTable("player_items", {
  id: serial("id").primaryKey(),
  uid: text("uid").notNull(),
  itemId: integer("item_id").notNull(),
  itemName: text("item_name").notNull(),
  itemType: text("item_type").notNull().default("material"), // currency | material | beach_card | cultivate | chest
  count: bigint("count", { mode: "number" }).notNull().default(0),
  showBag: boolean("show_bag").notNull().default(true),
  description: text("description").notNull().default(""),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

/**
 * 3. 蘑菇(精灵伙伴)实例表 (对应 GDMushroomData + MrManager + CultivateManager + MrBook)
 */
export const mushrooms = pgTable("mushrooms", {
  id: serial("id").primaryKey(),
  mushroomUid: text("mushroom_uid").notNull().unique(),
  uid: text("uid").notNull(),
  configId: integer("config_id").notNull(), // 如 10010, 130080(小乔), 140080(许褚), 150080(貂蝉)
  name: text("name").notNull(),
  rare: text("rare").notNull().default("SSR"), // N | R | SR | SSR | UR
  level: integer("level").notNull().default(1),
  star: integer("star").notNull().default(1),
  score: integer("score").notNull().default(1000),
  jobType: text("job_type").notNull().default("Land"), // Land | Mine | Logging | Power | Ship | Hero
  workState: text("work_state").notNull().default("Idle"), // Idle | Building | Beach | Mine | Ship | Contest
  buildingSlot: integer("building_slot").notNull().default(0),
  tiredState: integer("tired_state").notNull().default(1), // LocalEnum.BoxTiredState: 1 EXCITED, 2 NORMAL, 3 TIRED, 4 OUT_POWER
  skills: jsonb("skills").$type<string[]>().notNull().default([]),
  fetterGroup: text("fetter_group").notNull().default("暮光森友会"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/**
 * 4. 海岛建筑与地块扩建表 (对应 GDBuilding + BuildsManager + ExpansionManager + LocalEnum.ExpansionType)
 */
export const islandBuildings = pgTable("island_buildings", {
  id: serial("id").primaryKey(),
  uid: text("uid").notNull(),
  buildingId: integer("building_id").notNull(), // 2010~2080 农田, 1002 伐木场, 1003 饮品屋, 1004 厨房, 1005 花园, 1006 广场, 3010~3040 增益建筑
  name: text("name").notNull(),
  category: text("category").notNull().default("production"), // farm | production | buff | landmark
  level: integer("level").notNull().default(1),
  unlocked: boolean("unlocked").notNull().default(true),
  incomePerMin: integer("income_per_min").notNull().default(120),
  unclaimedCoin: integer("unclaimed_coin").notNull().default(600),
  prosperityAdd: integer("prosperity_add").notNull().default(50),
  workerMushroomUid: text("worker_mushroom_uid").notNull().default(""),
  workerName: text("worker_name").notNull().default(""),
  upgradeCostCoin: integer("upgrade_cost_coin").notNull().default(2000),
  upgradeCostWood: integer("upgrade_cost_wood").notNull().default(100),
  lastCollectAt: timestamp("last_collect_at").defaultNow().notNull(),
});

/**
 * 5. 贸易船、居民订单、雷达派遣与远征任务表 (对应 TradeShipModel + MrOrderModule + RadarModule + ExpeditionService)
 */
export const islandMissions = pgTable("island_missions", {
  id: serial("id").primaryKey(),
  uid: text("uid").notNull(),
  missionType: text("mission_type").notNull(), // trade_ship | resident_order | radar_task | expedition | week_task
  title: text("title").notNull(),
  quality: text("quality").notNull().default("SR"), // R | SR | SSR | Legend
  status: text("status").notNull().default("ready"), // ready | in_progress | completed | claimed
  requirementDesc: text("requirement_desc").notNull(),
  rewardCoin: integer("reward_coin").notNull().default(3000),
  rewardDiamond: integer("reward_diamond").notNull().default(20),
  rewardItemId: integer("reward_item_id").notNull().default(4006),
  rewardItemCount: integer("reward_item_count").notNull().default(10),
  assignedInfo: text("assigned_info").notNull().default(""),
  progress: integer("progress").notNull().default(0),
  targetProgress: integer("target_progress").notNull().default(100),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

/**
 * 6. 沙滩夺宝与小队争夺战表 (对应 BoxModule + BoxMineModule + ContestModule / TerritoryWar)
 */
export const territoryContests = pgTable("territory_contests", {
  id: serial("id").primaryKey(),
  periodId: text("period_id").notNull(),
  groupId: integer("group_id").notNull().default(1),
  stage: text("stage").notNull().default("Battle"), // Preheat | Registration | Task | Battle | Settlement
  teamId: text("team_id").notNull().unique(),
  teamNumber: integer("team_number").notNull().default(1),
  teamName: text("team_name").notNull(),
  captainUid: text("captain_uid").notNull(),
  captainName: text("captain_name").notNull(),
  rank: integer("rank").notNull().default(1),
  accumulatedScore: integer("accumulated_score").notNull().default(12000),
  defensePower: integer("defense_power").notNull().default(5400),
  attackPower: integer("attack_power").notNull().default(4800),
  carryResourceCount: integer("carry_resource_count").notNull().default(320),
  isOwnTeam: boolean("is_own_team").notNull().default(false),
  members: jsonb("members").$type<Array<{ uid: string; name: string; score: number; contribution: number; workState: string }>>().notNull().default([]),
  tasks: jsonb("tasks").$type<Array<{ taskId: number; title: string; progress: number; target: number; score: number; status: string }>>().notNull().default([]),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

/**
 * 7. 玩家社群二维码表 (对应 ChatGroupService.ts -> /client/group-qrcode/*)
 */
export const chatGroups = pgTable("chat_groups", {
  id: serial("id").primaryKey(),
  ownerUid: text("owner_uid").notNull(),
  ownerName: text("owner_name").notNull(),
  ownerType: integer("owner_type").notNull().default(1),
  name: text("name").notNull(),
  desc: text("desc").notNull().default(""),
  tagIds: text("tag_ids").notNull().default("1,2"),
  avatarUrl: text("avatar_url").notNull().default(""),
  writeCode: text("write_code").notNull(),
  readCode: text("read_code").notNull(),
  recommendScore: integer("recommend_score").notNull().default(1500),
  status: text("status").notNull().default("published"), // published | revoked | pending
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/**
 * 8. 商城礼包与充值订单表 (对应 PayManager.ts + LocalEnum.PayOrderState + GDGiftSku)
 */
export const payOrders = pgTable("pay_orders", {
  id: serial("id").primaryKey(),
  billNo: text("bill_no").notNull().unique(),
  uid: text("uid").notNull(),
  skuId: integer("sku_id").notNull(),
  productName: text("product_name").notNull(),
  rechargeType: text("recharge_type").notNull().default("GiftPack"), // GiftPack | VIPCard | GrowthFund | BattlePass | Diamond
  payChannel: integer("pay_channel").notNull().default(2), // 2 = PAY_CHANNEL_MINI_WX_VIRTUAL
  amountCents: integer("amount_cents").notNull().default(600),
  state: integer("state").notNull().default(300), // 100 Init, 200 Paid, 300 Delivered, 400 Close
  rewardSummary: text("reward_summary").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/**
 * 9. 风控行为监测记录表 (对应 RiskControlManager.ts + RiskAction.ts + RiskRuleConfig.ts)
 */
export const riskEvents = pgTable("risk_events", {
  id: serial("id").primaryKey(),
  uid: text("uid").notNull(),
  sessionId: text("session_id").notNull(),
  actionId: text("action_id").notNull(), // production_building_collect | trade_ship_start | beach_claim_reward 等
  sceneId: text("scene_id").notNull().default("main_island"),
  result: text("result").notNull().default("success"),
  elapsedMs: integer("elapsed_ms").notNull().default(1200),
  score: integer("score").notNull().default(0),
  riskLevel: text("risk_level").notNull().default("low"),
  hits: jsonb("hits").$type<string[]>().notNull().default([]),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/**
 * 10. GM 后台操作与审计日志表 (对应 DebugGmPanel.ts + DebugGmPanelExtensions.ts)
 */
export const gmAuditLogs = pgTable("gm_audit_logs", {
  id: serial("id").primaryKey(),
  operatorUid: text("operator_uid").notNull(),
  operatorRole: text("operator_role").notNull(),
  targetUid: text("target_uid").notNull(),
  funcName: text("func_name").notNull(), // add_item | consume_item | claim_task | set_gacha_count | set_battle_pass_stage | set_level | clear_inventory | reset_player
  endpoint: text("endpoint").notNull(),
  payload: text("payload").notNull(),
  status: text("status").notNull().default("SUCCESS"),
  message: text("message").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/**
 * 11. 逆向解包工具登记表 (严格对应 解包工具/_registry/tools.csv 13列规范)
 */
export const unpackToolsRegistry = pgTable("unpack_tools_registry", {
  id: serial("id").primaryKey(),
  toolName: text("tool_name").notNull(),
  platform: text("platform").notNull(), // wxmini | app | game | common
  version: text("version").notNull(), // SemVer 如 v2.0.0
  purpose: text("purpose").notNull(),
  usageCmd: text("usage_cmd").notNull(),
  sourceUrl: text("source_url").notNull(),
  notes: text("notes").notNull(),
  status: text("status").notNull().default("已收录"), // 规划中 | 已收录 | 待验证 | 已归档
  lastVerifiedDate: text("last_verified_date").notNull().default("2026-03-30"),
  runtimeEnv: text("runtime_env").notNull(),
  sha256: text("sha256").notNull().default("待校验"),
  authBasis: text("auth_basis").notNull().default("自有"),
  entryPath: text("entry_path").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
