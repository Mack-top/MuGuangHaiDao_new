import {
  pgTable,
  serial,
  varchar,
  integer,
  boolean,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

// 1. Players Table (Maps to AccountData.ts, PlayerData.ts, UserBaseInfo, LoginApi.ts)
export const players = pgTable("players", {
  id: serial("id").primaryKey(),
  uid: varchar("uid", { length: 64 }).notNull().unique(),
  openId: varchar("open_id", { length: 128 }).notNull(),
  nickName: varchar("nick_name", { length: 128 }).notNull(),
  avatar: varchar("avatar", { length: 256 }).notNull(),
  role: varchar("role", { length: 32 }).notNull().default("island_player"), // super_admin | gm_operator | guild_captain | island_player
  userLevel: integer("user_level").notNull().default(1),
  userExp: integer("user_exp").notNull().default(0),
  star: integer("star").notNull().default(120), // ITEM_STAR_ID = 1
  coin: integer("coin").notNull().default(50000), // ITEM_COIN_ID = 2 (菇菇币)
  diamond: integer("diamond").notNull().default(880), // ITEM_DIAMOND_ID = 3 (钻石)
  energy: integer("energy").notNull().default(150), // ITEM_ENERGY_ID = 4 (体力)
  waterCoin: integer("water_coin").notNull().default(300), // 水滴币
  prosperity: integer("prosperity").notNull().default(1250), // 海岛繁荣度
  mrCapacity: integer("mr_capacity").notNull().default(200), // 蘑菇精容量上限
  gachaCount: integer("gacha_count").notNull().default(25), // 孵化累计次数
  gachaLevel: integer("gacha_level").notNull().default(4), // 孵化屋等级
  beachLevel: integer("beach_level").notNull().default(12), // 沙滩人口等级 (max 38)
  battlePassStage: integer("battle_pass_stage").notNull().default(8), // 战令阶段
  battlePassExp: integer("battle_pass_exp").notNull().default(450),
  signInDays: integer("sign_in_days").notNull().default(5), // 七日签到进度
  guideCompleted: boolean("guide_completed").notNull().default(true),
  envCode: varchar("env_code", { length: 32 }).notNull().default("onlineWx"),
  status: integer("status").notNull().default(0), // 0 = active, 1 = banned
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// 2. Mushrooms Table (Maps to GDMushroom, MushroomInfo, CultivateManager.ts, MrBookManager.ts)
export const mushrooms = pgTable("mushrooms", {
  id: serial("id").primaryKey(),
  mrUid: varchar("mr_uid", { length: 64 }).notNull().unique(),
  ownerUid: varchar("owner_uid", { length: 64 }).notNull(),
  cfgId: integer("cfg_id").notNull(), // e.g., 130080 (小乔), 140080 (许褚), 150080 (貂蝉), 10010~10050
  name: varchar("name", { length: 128 }).notNull(),
  rare: varchar("rare", { length: 16 }).notNull().default("SR"), // N | R | SR | SSR | UR
  mrType: varchar("mr_type", { length: 32 }).notNull().default("Land"), // Land | Mine | Logging | Power | Ship | Hero
  level: integer("level").notNull().default(1),
  stars: integer("stars").notNull().default(1),
  score: integer("score").notNull().default(300),
  toxicity: integer("toxicity").notNull().default(100), // 毒性属性 (TablesManager.getRateToxicity)
  delicious: integer("delicious").notNull().default(100), // 美味属性 (TablesManager.getRateDelicious)
  nutrition: integer("nutrition").notNull().default(100), // 营养属性 (TablesManager.getRateNutrition)
  themeName: varchar("theme_name", { length: 64 }).notNull().default("暮光森灵"),
  assignedSlot: varchar("assigned_slot", { length: 64 }).notNull().default("IDLE"),
  tiredState: varchar("tired_state", { length: 32 }).notNull().default("FRESH"), // FRESH | WORKING | TIRED
  codexUnlocked: boolean("codex_unlocked").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 3. Island Buildings Table (Maps to GDBuilding, GDBuildingLevel, BuildsManager.ts, ExpansionManager.ts)
export const islandBuildings = pgTable("island_buildings", {
  id: serial("id").primaryKey(),
  buildingUid: varchar("building_uid", { length: 64 }).notNull().unique(),
  ownerUid: varchar("owner_uid", { length: 64 }).notNull(),
  buildingCfgId: integer("building_cfg_id").notNull(), // 1010, 1020, 2010, etc.
  name: varchar("name", { length: 128 }).notNull(),
  areaCode: varchar("area_code", { length: 32 }).notNull().default("AREA_1010"),
  slotIndex: integer("slot_index").notNull().default(1),
  level: integer("level").notNull().default(1),
  maxLevel: integer("max_level").notNull().default(30),
  unlocked: boolean("unlocked").notNull().default(true),
  outputItemId: integer("output_item_id").notNull().default(2),
  outputPerHour: integer("output_per_hour").notNull().default(1200),
  unclaimedOutput: integer("unclaimed_output").notNull().default(3600),
  workerMrUid: varchar("worker_mr_uid", { length: 64 }).notNull().default(""),
  prosperityBonus: integer("prosperity_bonus").notNull().default(150),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// 4. Player Items / Warehouse Table (Maps to PlayerData._items, GDItem, UIWarehousepanel)
export const playerItems = pgTable("player_items", {
  id: serial("id").primaryKey(),
  ownerUid: varchar("owner_uid", { length: 64 }).notNull(),
  itemId: integer("item_id").notNull(), // e.g., 1, 2, 3, 4, 501, 502, 503, 4006, 4007, 3101, 5002
  itemName: varchar("item_name", { length: 128 }).notNull(),
  category: varchar("category", { length: 32 }).notNull().default("material"), // currency | material | hatch | beach | radar | contest
  quality: varchar("quality", { length: 16 }).notNull().default("SR"),
  count: integer("count").notNull().default(0),
  description: text("description").notNull().default(""),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// 5. Expedition / Radar / TradeShip / BeachBox / Mine Tasks (Maps to ShipManager, RadarModule, BoxModule, BoxMineModule)
export const expeditionTasks = pgTable("expedition_tasks", {
  id: serial("id").primaryKey(),
  taskUid: varchar("task_uid", { length: 64 }).notNull().unique(),
  ownerUid: varchar("owner_uid", { length: 64 }).notNull(),
  taskModule: varchar("task_module", { length: 32 }).notNull(), // TRADE_SHIP | RADAR | EXPEDITION | BEACH_BOX | CRYSTAL_MINE | MR_ORDER
  title: varchar("title", { length: 128 }).notNull(),
  difficulty: varchar("difficulty", { length: 16 }).notNull().default("3星"),
  status: varchar("status", { length: 32 }).notNull().default("IN_PROGRESS"), // READY | IN_PROGRESS | CAN_CLAIM | COMPLETED
  dispatchedMrUid: varchar("dispatched_mr_uid", { length: 64 }).notNull().default(""),
  requiredScore: integer("required_score").notNull().default(500),
  rewardItemId: integer("reward_item_id").notNull().default(2),
  rewardItemName: varchar("reward_item_name", { length: 64 }).notNull().default("菇菇币"),
  rewardCount: integer("reward_count").notNull().default(5000),
  assistCount: integer("assist_count").notNull().default(1),
  finishAt: varchar("finish_at", { length: 64 }).notNull().default("2026-12-01 22:00"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 6. Territory War / Box Contest Teams (Maps to ContestModule.ts, BoxContestModule.ts, GDTerritoryWar*)
export const territoryWarTeams = pgTable("territory_war_teams", {
  id: serial("id").primaryKey(),
  teamCode: varchar("team_code", { length: 64 }).notNull().unique(),
  periodId: varchar("period_id", { length: 64 }).notNull().default("S223_2026_W48"),
  teamName: varchar("team_name", { length: 128 }).notNull(),
  captainUid: varchar("captain_uid", { length: 64 }).notNull(),
  captainName: varchar("captain_name", { length: 128 }).notNull(),
  stage: varchar("stage", { length: 32 }).notNull().default("BATTLE"), // PREWARM | SIGNUP | MATCHING | BATTLE | SETTLEMENT
  memberCount: integer("member_count").notNull().default(4),
  maxMembers: integer("max_members").notNull().default(5),
  campPower: integer("camp_power").notNull().default(18500),
  warehouseScore: integer("warehouse_score").notNull().default(42800),
  plunderCount: integer("plunder_count").notNull().default(6),
  shieldActive: boolean("shield_active").notNull().default(true),
  rankPosition: integer("rank_position").notNull().default(1),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// 7. Luban Config Tables Registry (Maps to TablesManager.ts & schemaLuBan.ts 244 GD* tables)
export const lubanConfigs = pgTable("luban_configs", {
  id: serial("id").primaryKey(),
  tableName: varchar("table_name", { length: 128 }).notNull().unique(),
  moduleGroup: varchar("module_group", { length: 64 }).notNull(),
  recordCount: integer("record_count").notNull().default(0),
  versionHash: varchar("version_hash", { length: 64 }).notNull().default("223_f4900"),
  sampleJson: text("sample_json").notNull(),
  description: text("description").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// 8. GM Command Audit Logs (Maps to DebugGmPanel.ts & /admin/v2/user_gm_item/*)
export const gmAuditLogs = pgTable("gm_audit_logs", {
  id: serial("id").primaryKey(),
  operatorUid: varchar("operator_uid", { length: 64 }).notNull(),
  operatorRole: varchar("operator_role", { length: 32 }).notNull(),
  targetUid: varchar("target_uid", { length: 64 }).notNull(),
  gmCommand: varchar("gm_command", { length: 64 }).notNull(),
  endpoint: varchar("endpoint", { length: 128 }).notNull(),
  payloadJson: text("payload_json").notNull(),
  resultStatus: varchar("result_status", { length: 32 }).notNull().default("SUCCESS"),
  resultMessage: text("result_message").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 9. Unpack & Reverse Engineering Tool Registry (Maps to 解包工具/_registry/tools.csv & 00_规范与说明)
export const unpackRegistryTools = pgTable("unpack_registry_tools", {
  id: serial("id").primaryKey(),
  toolId: varchar("tool_id", { length: 64 }).notNull().unique(),
  name: varchar("name", { length: 128 }).notNull(),
  category: varchar("category", { length: 64 }).notNull(), // 01_解包工具 | 02_解密工具 | 03_API调试 | 04_Key与凭证管理 | 05_通用辅助
  platform: varchar("platform", { length: 64 }).notNull(), // 微信小程序 | APP | 游戏 | 跨平台
  version: varchar("version", { length: 32 }).notNull(), // SemVer e.g. v2.0.0
  status: varchar("status", { length: 32 }).notNull().default("已收录"), // 已收录 | 待验证 | 规划中 | 已归档
  targetAppId: varchar("target_app_id", { length: 64 }).notNull().default("wx40672c6f884bb771"),
  authBoundary: varchar("auth_boundary", { length: 256 }).notNull(),
  commandTemplate: text("command_template").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
