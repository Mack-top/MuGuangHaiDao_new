/**
 * 【暮光海岛】(wx40672c6f884bb771) 核心逆向领域模型、枚举、协议字典、GM礼包与RBAC权限定义
 * 严格对齐原工程:
 * - chunks:///_virtual/EnvConf.ts & Env.ts
 * - chunks:///_virtual/ModuleEnum.ts & LocalEnum.ts
 * - chunks:///_virtual/ProtocolDefMgr.ts & proto_c2s.js / proto_s2c.js
 * - chunks:///_virtual/DebugGmPanel.ts & DebugGmPanelExtensions.ts
 * - chunks:///_virtual/RiskAction.ts & RiskRuleConfig.ts
 * - 解包工具/00_规范与说明/{01_命名规范, 02_记录字段规范, 03_合规与授权边界}.md
 */

export type RoleType = "super_admin" | "gm_operator" | "auditor" | "player";

export interface RolePermissionConfig {
  role: RoleType;
  label: string;
  badgeColor: string;
  description: string;
  menus: string[];
  permissions: string[];
}

export const RBAC_ROLES: Record<RoleType, RolePermissionConfig> = {
  super_admin: {
    role: "super_admin",
    label: "超级管理员 (Super Admin)",
    badgeColor: "bg-amber-500/20 text-amber-300 border-amber-500/40",
    description: "拥有全站海岛业务端、GM运营指令、风控规则配置、争夺战调度、解包工具登记与账号管理全部权限",
    menus: [
      "island_overview",
      "cultivate_room",
      "port_orders",
      "beach_contest",
      "social_shop",
      "gm_console",
      "contest_ops",
      "chatgroup_pay_ops",
      "risk_control",
      "reverse_registry",
      "rbac_audit",
    ],
    permissions: [
      "island:play",
      "gm:add_item",
      "gm:set_level",
      "gm:skip_task",
      "gm:clear_inventory",
      "gm:reset_player",
      "gm:specific_login",
      "ops:contest_stage",
      "ops:chatgroup_revoke",
      "ops:pay_deliver",
      "risk:config",
      "registry:write",
    ],
  },
  gm_operator: {
    role: "gm_operator",
    label: "GM 运营管理员 (GM Operator)",
    badgeColor: "bg-cyan-500/20 text-cyan-300 border-cyan-500/40",
    description: "负责日常玩家道具发放、等级/战令调整、任务跳过、争夺战期次切换、社群二维码审核与订单补发",
    menus: [
      "island_overview",
      "cultivate_room",
      "port_orders",
      "beach_contest",
      "social_shop",
      "gm_console",
      "contest_ops",
      "chatgroup_pay_ops",
    ],
    permissions: [
      "island:play",
      "gm:add_item",
      "gm:set_level",
      "gm:skip_task",
      "gm:specific_login",
      "ops:contest_stage",
      "ops:chatgroup_revoke",
      "ops:pay_deliver",
    ],
  },
  auditor: {
    role: "auditor",
    label: "合规与风控审计员 (Security Auditor)",
    badgeColor: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
    description: "负责行为风控评分监测、GM操作审计流水、逆向解包工具合规边界核查与协议字典查阅（只读后台操作）",
    menus: [
      "island_overview",
      "risk_control",
      "reverse_registry",
      "rbac_audit",
    ],
    permissions: ["island:play", "risk:config", "registry:write"],
  },
  player: {
    role: "player",
    label: "海岛玩家 (Island Player)",
    badgeColor: "bg-purple-500/20 text-purple-300 border-purple-500/40",
    description: "标准玩家视角：体验海岛建造、菇菇孵化培育、贸易船/订单派遣、沙滩夺宝、小队争夺战、商城与社群",
    menus: [
      "island_overview",
      "cultivate_room",
      "port_orders",
      "beach_contest",
      "social_shop",
    ],
    permissions: ["island:play"],
  },
};

/**
 * 原包 EnvConf.ts 与 Env.ts 环境枚举及脱敏配置
 */
export const GAME_ENVIRONMENTS = [
  {
    env: "onlineWx",
    label: "微信正式服 (onlineWx)",
    projectId: "proj__T8pni3-vQnkkBDV",
    gameId: "688ae3e6c9a7d5abbc4e8afb",
    wxAppId: "wx40672c6f884bb771",
    host: "https://game-account.easygame2021.com",
    socketHost: "wss://game-mushroom.easygame2021.com/mushroom/ws/player",
    cfgHost: "https://incubator-static.easygame2021.com/mix-game/mr_wx_online/",
    chatGroupHost: "https://joyo-game-ops.easygame2021.com/api",
    gmHost: "/api/admin/v2/user_gm_item",
    secKeyPlaceholder: "${GM_SEC_KEY} (见 secure_store)",
  },
  {
    env: "beta",
    label: "Beta 预发服 (beta)",
    projectId: "proj__T8pni3-vQnkkBDV",
    gameId: "68bfe4c68b62fb427c8e96c0",
    wxAppId: "wx40672c6f884bb771",
    host: "https://beta-game-account.easygame2021.com",
    socketHost: "wss://beta-game-mushroom-2.easygame2021.com/mushroom/ws/player",
    cfgHost: "https://incubator-static.easygame2021.com/mix-game/",
    chatGroupHost: "https://joyo-game-ops.easygame2021.com/api",
    gmHost: "https://beta-game-mushroom-2.easygame2021.com/admin/v2/user_gm_item",
    secKeyPlaceholder: "${BETA_ADMIN_SECRET}",
  },
  {
    env: "wxtest",
    label: "微信测试服 (wxtest)",
    projectId: "proj_98HFNruWmJWx8To1",
    gameId: "671f5853452adbfaef100e20",
    wxAppId: "wx40672c6f884bb771",
    host: "https://beta-game-account.easygame2021.com",
    socketHost: "wss://beta-game-mushroom.easygame2021.com/mushroom/ws/player",
    cfgHost: "https://incubator-static.easygame2021.com/mix-game/",
    chatGroupHost: "https://joyo-game-ops.easygame2021.com/api",
    gmHost: "https://beta-game-mushroom.easygame2021.com/admin/v2/user_gm_item",
    secKeyPlaceholder: "${BETA_ADMIN_SECRET}",
  },
  {
    env: "betaK3s",
    label: "K3s 内网集群 (betaK3s)",
    projectId: "proj_98HFNruWmJWx8To1",
    gameId: "671f5853452adbfaef100e20",
    wxAppId: "wx40672c6f884bb771",
    host: "https://beta-game-account.easygame2021.com",
    socketHost: "ws://game-mushroom.local.com/mushroom/ws/player",
    cfgHost: "http://game-mushroom.local.com/",
    chatGroupHost: "https://joyo-game-ops.easygame2021.com/api",
    gmHost: "http://game-mushroom.local.com/admin/v2/user_gm_item",
    secKeyPlaceholder: "${K3S_GM_SEC_KEY}",
  },
  {
    env: "onlineWxTw",
    label: "贪玩微信联运服 (onlineWxTw)",
    projectId: "proj__T8pni3-vQnkkBDV",
    gameId: "688ae3e6c9a7d5abbc4e8afb",
    wxAppId: "wx40672c6f884bb771",
    host: "https://third-account.easygame2021.com",
    socketHost: "wss://game-mushroom.easygame2021.com/mushroom/ws/player",
    cfgHost: "https://incubator-static.easygame2021.com/mix-game/",
    chatGroupHost: "https://joyo-game-ops.easygame2021.com/api",
    gmHost: "/api/admin/v2/user_gm_item",
    secKeyPlaceholder: "${TW_GM_SEC_KEY}",
  },
];

/**
 * 原包 LocalEnum.ItemId 核心道具字典
 */
export const ITEM_CATALOG: Record<
  number,
  { id: number; name: string; type: string; desc: string }
> = {
  1: { id: 1, name: "菇菇币 (Coin)", type: "currency", desc: "暮光海岛通用货币，用于建筑升级、培育与购买" },
  2: { id: 2, name: "海岛星星 (Star)", type: "currency", desc: "升级图鉴星级与解锁高阶奖励" },
  3: { id: 3, name: "角色经验 (Exp)", type: "currency", desc: "提升岛主等级，解锁更多地块与玩法" },
  4: { id: 4, name: "暮光钻石 (Diamond)", type: "currency", desc: "稀有货币，用于加速培育、刷新订单与购买卡片" },
  5: { id: 5, name: "水滴币 (WaterCoin)", type: "currency", desc: "水滴兑换商店专属货币" },
  6: { id: 6, name: "海岛木材 (Wood)", type: "material", desc: "伐木场产出，用于扩建地块与修筑设施" },
  8: { id: 8, name: "海岛繁荣度 (Prosperity)", type: "currency", desc: "建造与升级生产建筑提升繁荣度，决定岛屿阶段" },
  9: { id: 9, name: "争夺战勋章 (Contest)", type: "currency", desc: "小队争夺战专属积分货币" },
  70: { id: 70, name: "战令经验章 (BattlePassItem)", type: "currency", desc: "提升暮光通行证战令阶段" },
  300: { id: 300, name: "大力药水 (PotionPower)", type: "beach_card", desc: "沙滩夺宝提升菇菇搬运力量" },
  301: { id: 301, name: "沙滩上阵卡 (BoxCardPlace)", type: "beach_card", desc: "在他人沙滩额外部署夺宝菇菇" },
  302: { id: 302, name: "驱逐卡 (BoxCardKickOut)", type: "beach_card", desc: "将敌方夺宝菇菇驱逐出沙滩" },
  303: { id: 303, name: "抢夺卡 (BoxCardGrab)", type: "beach_card", desc: "直接争夺沙滩高价值宝箱路线" },
  304: { id: 304, name: "精力恢复药水 (TiredPotion)", type: "beach_card", desc: "消除菇菇疲劳状态 (TIRED -> EXCITED)" },
  310: { id: 310, name: "争夺战驱逐卡 (BoxContestCardKickOut)", type: "beach_card", desc: "小队争夺战专用驱逐战术卡" },
  311: { id: 311, name: "争夺战抢夺卡 (BoxContestCardGrab)", type: "beach_card", desc: "小队争夺战专用抢夺战术卡" },
  312: { id: 312, name: "争夺战力量卡 (BoxContestCardPower)", type: "beach_card", desc: "小队争夺战全队搬运力加成" },
  313: { id: 313, name: "争夺战加速卡 (BoxContestCardSpeed)", type: "beach_card", desc: "小队争夺战搬运移速提升" },
  501: { id: 501, name: "初级培育营养液", type: "cultivate", desc: "缩短双亲培育冷却并提高继承概率" },
  502: { id: 502, name: "高级基因结晶", type: "cultivate", desc: "提升培育变异 (Mutate) 与升品 (rareUp) 概率" },
  503: { id: 503, name: "传说孢子精华", type: "cultivate", desc: "高阶菇菇升星与觉醒核心材料" },
  1400: { id: 1400, name: "贸易船起航券 (ItemShipTicket)", type: "material", desc: "立即完成贸易船远航订单" },
  2001: { id: 2001, name: "月光珊瑚木", type: "material", desc: "扩建高阶海岛地块的珍稀建材" },
  3101: { id: 3101, name: "雷达探测仪I型", type: "material", desc: "解锁高星雷达派遣任务" },
  4000: { id: 4000, name: "海浪能量 (Wave)", type: "beach_card", desc: "刷新沙滩宝箱海浪波次" },
  4001: { id: 4001, name: "七彩海螺", type: "material", desc: "提升沙滩人口上限等级 (GDBeachPopulation)" },
  4005: { id: 4005, name: "菇菇体力果 (MrPower)", type: "cultivate", desc: "补充打工菇体力" },
  4006: { id: 4006, name: "孵化露珠 (MrDew4006)", type: "cultivate", desc: "每10滴露珠可进行1次高级菇菇孵化 (MushroomGachaDraw)" },
};

/**
 * 原包 DebugGmPanel.ts & DebugGmPanelExtensions.ts 内置 GM 快捷礼包配置
 */
export const GM_ITEM_PACKAGES: Record<
  string,
  {
    key: string;
    name: string;
    desc: string;
    items: Array<{ itemId: number; itemCount: number; description: string }>;
  }
> = {
  NEWBIE_PACKAGE: {
    key: "NEWBIE_PACKAGE",
    name: "新手启航包 (NEWBIE_PACKAGE)",
    desc: "对应 DebugGmPanelExtensions.ITEM_PACKAGES.NEWBIE_PACKAGE",
    items: [
      { itemId: 1, itemCount: 50000, description: "新手金币" },
      { itemId: 4, itemCount: 100, description: "新手钻石" },
      { itemId: 3, itemCount: 1000, description: "新手经验" },
    ],
  },
  RESOURCE_PACKAGE: {
    key: "RESOURCE_PACKAGE",
    name: "海量资源包 (RESOURCE_PACKAGE)",
    desc: "对应 DebugGmPanelExtensions.ITEM_PACKAGES.RESOURCE_PACKAGE",
    items: [
      { itemId: 1, itemCount: 1000000, description: "大量金币" },
      { itemId: 4, itemCount: 10000, description: "大量钻石" },
      { itemId: 2001, itemCount: 5000, description: "高级材料" },
    ],
  },
  GRADUATION_PACKAGE: {
    key: "GRADUATION_PACKAGE",
    name: "毕业大礼包 (nodeBtnItemAll)",
    desc: "对应 DebugGmPanel.onBtnItemAllClick 全套养成与孵化毕业资源",
    items: [
      { itemId: 1, itemCount: 9999999, description: "毕业菇菇币" },
      { itemId: 4, itemCount: 5000, description: "毕业钻石" },
      { itemId: 4006, itemCount: 250, description: "孵化露珠 (25连抽)" },
      { itemId: 502, itemCount: 999, description: "高级基因结晶" },
      { itemId: 503, itemCount: 999, description: "传说孢子精华" },
      { itemId: 4001, itemCount: 5000, description: "七彩海螺" },
    ],
  },
  RADAR_PACKAGE: {
    key: "RADAR_PACKAGE",
    name: "雷达任务礼包 (nodeBtnRadarGift)",
    desc: "对应 DebugGmPanel.onBtnRadarGiftClick 雷达探索材料组",
    items: [
      { itemId: 3101, itemCount: 1000, description: "雷达探测仪I型" },
      { itemId: 1400, itemCount: 50, description: "贸易船起航券" },
    ],
  },
  BEACH_PACKAGE: {
    key: "BEACH_PACKAGE",
    name: "沙滩升级与战术卡包 (nodeBtnBoxLvlUpgrade)",
    desc: "对应 DebugGmPanel.onBtnBoxLvlUpgradeClick 沙滩升级与夺宝卡组",
    items: [
      { itemId: 4000, itemCount: 500, description: "海浪能量" },
      { itemId: 4001, itemCount: 2000, description: "七彩海螺" },
      { itemId: 301, itemCount: 20, description: "沙滩上阵卡" },
      { itemId: 302, itemCount: 20, description: "驱逐卡" },
      { itemId: 303, itemCount: 20, description: "抢夺卡" },
      { itemId: 304, itemCount: 30, description: "精力恢复药水" },
    ],
  },
};

/**
 * 原包 DebugGmPanel.ts 中的快捷跳过任务 ID 枚举
 */
export const GM_SKIP_TASKS = [
  { key: "NEW_PLAYER", taskId: 10051, label: "跳过新手引导任务 (10051)" },
  { key: "CLAIM_TASK", taskId: 10121, label: "跳过图鉴解锁任务 (10121)" },
  { key: "MINING_FIELD", taskId: 10131, label: "跳过矿场解锁任务 (10131)" },
  { key: "TRADE_SHIP", taskId: 10611, label: "跳过贸易船解锁任务 (10611)" },
  { key: "BEACH", taskId: 10621, label: "跳过沙滩夺宝解锁任务 (10621)" },
  { key: "END_ALL", taskId: 10591, label: "跳过主线全部任务 (10591)" },
];

/**
 * 原包 ModuleEnum.ts 定义的 40 个业务模块清单
 */
export const MODULE_ENUM_LIST = [
  { id: 0, code: "MODULE_PLAYER", name: "玩家基础模块 (PlayerModule)", scene: "全局/主城" },
  { id: 1, code: "MODULE_TASK", name: "主线与NPC任务 (QuestManager)", scene: "主岛" },
  { id: 2, code: "MODULE_GAME", name: "核心玩法调度 (GamePlayModule)", scene: "全局" },
  { id: 3, code: "MODULE_CITY", name: "内城建设管理 (BuildsManager)", scene: "主岛" },
  { id: 8, code: "MODULE_FRIEND", name: "社交与好友系统 (SocialModule)", scene: "社交面板" },
  { id: 10, code: "MODULE_Mail", name: "邮件投递系统 (MailModule)", scene: "邮件弹窗" },
  { id: 11, code: "MODULE_SignIn", name: "每日签到模块 (SignModule)", scene: "签到弹窗" },
  { id: 12, code: "MODULE_Activity", name: "限时活动与战令 (ActivityManager)", scene: "活动中心" },
  { id: 13, code: "MODULE_Rank", name: "多维排行榜 (RankModule)", scene: "排行榜" },
  { id: 19, code: "MODULE_Shop", name: "商城与VIP特权卡 (ShopModule)", scene: "商城面板" },
  { id: 20, code: "MODULE_Collect", name: "菇菇图鉴与羁绊 (MrBookMain)", scene: "图鉴馆" },
  { id: 24, code: "MODULE_Land", name: "海岛农场与偷菜 (LandModule)", scene: "海岛农田" },
  { id: 27, code: "MODULE_Box", name: "沙滩夺宝与海鸟订单 (BoxModule)", scene: "暮光沙滩" },
  { id: 28, code: "MODULE_MrOrder", name: "海岛居民订单 (MrOrderModule)", scene: "订单大厅" },
  { id: 29, code: "MODULE_Radar", name: "雷达探索与派遣 (RadarModule)", scene: "雷达站" },
  { id: 30, code: "MODULE_Gift", name: "首充/直购/三国菇礼包 (GiftModule)", scene: "礼包弹窗" },
  { id: 31, code: "MODULE_BreedFriend", name: "好友助培与赠送 (BreedFriendModule)", scene: "培育室" },
  { id: 33, code: "MODULE_Prosperity", name: "海岛繁荣度系统 (ProsperityModule)", scene: "主岛顶栏" },
  { id: 35, code: "MODULE_BoxMine", name: "海岛深渊矿场 (BoxMineModule)", scene: "矿场地图" },
  { id: 36, code: "MODULE_Contest", name: "小队争夺战赛事 (ContestModule)", scene: "争夺战赛场" },
  { id: 37, code: "MODULE_BoxContest", name: "争夺战实时沙盘对抗 (BoxContestModule)", scene: "争夺战沙盘" },
  { id: 38, code: "MODULE_SubScription", name: "订阅与私域社群 (SubScriptionModule)", scene: "私域社群" },
];

/**
 * 原包 RiskRuleConfig.ts 默认风控引擎参数
 */
export const DEFAULT_RISK_RULE_CONFIG = {
  version: "local-v2",
  rapidActionMs: 800,
  rapidActionScore: 10,
  lowVarianceWindow: 20,
  lowIntervalStdDevMs: 180,
  lowVarianceScore: 25,
  repeatedRouteMinimum: 12,
  repeatedRouteScore: 25,
  longSessionMs: 14400000,
  longSessionMinimumAttempts: 60,
  longSessionScore: 15,
  productionCollectionBatchGapMs: 90000,
  productionCollectionStableBatchWindow: 8,
  productionCollectionIntervalStdDevMs: 30000,
  productionCollectionScore: 15,
  fixedPointerPositionMinimum: 20,
  fixedPointerPositionScore: 25,
  mediumRiskScore: 25,
  highRiskScore: 50,
};

/**
 * 逆向解析出的核心通信协议清单（覆盖 HTTP + WebSocket Protobuf C2LS / LS2C）
 */
export const PROTOCOL_DICTIONARY = [
  {
    category: "Account & Auth (HTTP)",
    name: "POST /user/login",
    c2s: "LoginApi.betaLogin / wxLogin / twWxLogin",
    s2c: "LoginResponse { uid, openId, token, expireMs }",
    module: "LoginApi.ts",
    desc: "多端统一登录鉴权接口，支持微信 code 登录、贪玩联运登录及 223 新增的指定 Token 测试登录",
  },
  {
    category: "Account & Auth (HTTP)",
    name: "POST /admin/user/remove",
    c2s: "FormData { gameId, uid } (Header: admin_secret)",
    s2c: "HTTP 200 OK",
    module: "DebugGmPanel.ts",
    desc: "GM 后台清理/重置指定 gameId 下的玩家账号数据",
  },
  {
    category: "GM Admin v2 (HTTP)",
    name: "POST /admin/v2/user_gm_item/{func}",
    c2s: "Query { uid, itemId, itemCount, taskId, gachaCount, activityId, targetStage, level }",
    s2c: "JSON { err_code: 0, data }",
    module: "DebugGmPanel.ts / DebugGmPanelExtensions.ts",
    desc: "GM 核心接口，支持 add_item, consume_item, claim_task, set_gacha_count, set_battle_pass_stage, set_level, clear_inventory, reset_player",
  },
  {
    category: "ChatGroup Ops (HTTP)",
    name: "GET/POST /client/group-qrcode/*",
    c2s: "list | detail | publish-with-qrcode | revoke | qrcode-info",
    s2c: "JSON { err_code: 0, data }",
    module: "ChatGroupService.ts",
    desc: "玩家社群二维码发布、标签筛选分页查询与违规撤回接口（需配合 WebSocket GetGroupQrcodeAuth 获取读写凭证）",
  },
  {
    category: "Island & Building (WS Proto)",
    name: "ProductionBuilding",
    c2s: "C2LS_GetProductionBuildingList / C2LS_ProductionBuildingLevelUp / C2LS_CollectProductionBuilding / C2LS_MushroomUpDownProductionBuilding",
    s2c: "LS2C_GetProductionBuildingList_Ack / LS2C_CollectProductionBuilding_Ack",
    module: "BuildFactoryMgr.ts / BuildsManager.ts",
    desc: "海岛生产建筑列表同步、升级、打工菇上下阵及金币收益收取",
  },
  {
    category: "Expansion & Farm (WS Proto)",
    name: "MapTile & Farm",
    c2s: "C2LS_GetMapTileList / C2LS_ExpandMapTile / C2LS_CollectFarmCoin / C2LS_StealProductionBuilding",
    s2c: "LS2C_GetMapTileList_Ack / LS2C_StealProductionBuilding_Ack",
    module: "ExpansionManager.ts / LandModule.ts",
    desc: "海岛迷雾地块扩建、农田种植收割及拜访好友偷菜互动",
  },
  {
    category: "Mushroom & Cultivate (WS Proto)",
    name: "Gacha & Cultivate",
    c2s: "C2LS_MushroomGachaDraw / C2LS_Cultivate / C2LS_HarvestMushroom / C2LS_MushroomLevelUp / C2LS_DecomposeMushroom",
    s2c: "LS2C_MushroomGachaDraw_Ack / LS2C_Cultivate_Ack / LS2C_HarvestMushroom_Ack",
    module: "MushroomManager.ts / CultivateManager.ts",
    desc: "露珠孵化抽卡、双亲基因培育（继承/变异/升品）、菇菇升级、分解与放生",
  },
  {
    category: "BreedFriend & Codex (WS Proto)",
    name: "BreedFriend & MrBook",
    c2s: "C2LS_SendFriendCultivationRequest / C2LS_GetMushroomCodexInfo / C2LS_ClaimMushroomCodexReward",
    s2c: "LS2C_GetMushroomCodexInfo_Ack / LS2C_ClaimMushroomCodexReward_Ack",
    module: "BreedFriendModule.ts / MrBookManager.ts",
    desc: "好友菇菇赠送助培、菇菇图鉴激活、星级阶段奖励与羁绊光环",
  },
  {
    category: "Port, Order & Radar (WS Proto)",
    name: "TradeShip & Radar & Dispatch",
    c2s: "C2LS_GetTradeShipInfo / C2LS_SubmitTradeShipOrder / C2LS_StartTradeShip / C2LS_StartRadarTask / C2LS_StartDispatchTask / C2LS_JoinExpedition",
    s2c: "LS2C_GetTradeShipInfo_Ack / LS2C_StartTradeShip_Ack / LS2C_GetRadarInfo_Ack",
    module: "ShipManager.ts / RadarModule.ts / ExpeditionService.ts",
    desc: "港口贸易船装货远航、居民日常订单、雷达探测与组队远征协作",
  },
  {
    category: "Beach & Mine (WS Proto)",
    name: "Beach Tug-of-War & Mine",
    c2s: "C2LS_GetOtherBeachInfo / C2LS_ChangeCamp / C2LS_UpgradeBeach / C2LS_UseBeachItem / C2LS_GetMineSceneInfo",
    s2c: "LS2C_GetOtherBeachInfo_Ack / LS2C_SyncRefreshBeach_Ack / LS2C_GetMineSceneInfo_Ack",
    module: "BoxModule.ts / BoxMineModule.ts",
    desc: "沙滩多跑道拔河夺宝、阵容派遣、海鸟特殊订单、战术卡使用与深渊矿场挖掘",
  },
  {
    category: "TerritoryWar Contest (WS Proto)",
    name: "TerritoryWar (争夺战)",
    c2s: "C2LS_GetTerritoryWarInfo / C2LS_CreateTerritoryWarTeam / C2LS_RegisterTerritoryWarTeam / C2LS_GetTerritoryWarTaskInfo / C2LS_ChangeTerritoryWarCamp / C2LS_SubmitTerritoryWarDistribution",
    s2c: "LS2C_GetTerritoryWarInfo_Ack / LS2C_GetTerritoryWarSceneInfo_Ack / LS2C_GetTerritoryWarSettlement_Ack",
    module: "ContestModule.ts / BoxContestModule.ts",
    desc: "五阶段小队争夺战（预热 -> 报名 -> 筹备任务 -> 实时沙盘夺宝对战 -> 队长战利品分配结算）",
  },
  {
    category: "Shop, Pay & Activity (WS Proto)",
    name: "Pay & BattlePass & DrawActivity",
    c2s: "C2LS_CreatePayOrder / C2LS_PayDeliver / C2LS_GetBattlePassInfo / C2LS_ClaimBeachGrowthFundReward / C2LS_DrawActivityDraw",
    s2c: "LS2C_CreatePayOrder_Ack / LS2C_PayDeliver_Ack / LS2C_GetBattlePassInfo_Ack",
    module: "PayManager.ts / BattlePassService.ts / DrawActivityService.ts",
    desc: "礼包直购与虚拟支付下单发货、战令通行证、海滩成长基金、三国名将菇（小乔/许褚/貂蝉）礼包与转盘抽奖",
  },
];
