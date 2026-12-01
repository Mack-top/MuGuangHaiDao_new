export type RoleCode = "super_admin" | "gm_operator" | "guild_captain" | "island_player";

export interface RoleDefinition {
  code: RoleCode;
  name: string;
  badgeColor: string;
  description: string;
  allowedMenus: string[];
  allowedGmActions: string[];
  allowedProtoCategories: string[];
}

export const ROLE_DEFINITIONS: Record<RoleCode, RoleDefinition> = {
  super_admin: {
    code: "super_admin",
    name: "超级管理员 (Super Admin)",
    badgeColor: "amber",
    description: "拥有暮光海岛全模块访问权、GM指令执行权(ad_sec_v2)、账号管理权(admin_secret)、Luban配置表热更与解包工具库登记权限",
    allowedMenus: [
      "overview",
      "island",
      "cultivate",
      "expedition",
      "contest",
      "activity",
      "gm_console",
      "admin_system",
      "uniapp_arch",
    ],
    allowedGmActions: [
      "add_item",
      "consume_item",
      "claim_task",
      "set_gacha_count",
      "set_battle_pass_stage",
      "preset_pack",
      "upgrade_building",
      "unlock_beach",
      "complete_guide",
      "remove_user",
    ],
    allowedProtoCategories: ["ALL"],
  },
  gm_operator: {
    code: "gm_operator",
    name: "GM运维专员 (GM Operator)",
    badgeColor: "emerald",
    description: "负责日常线上/测试服(beta/wxtest)道具补发、任务跳过、战令阶段调整、Luban配置核验与解包工具登记，无权删除生产玩家账号",
    allowedMenus: [
      "overview",
      "island",
      "cultivate",
      "expedition",
      "contest",
      "activity",
      "gm_console",
      "admin_system",
      "uniapp_arch",
    ],
    allowedGmActions: [
      "add_item",
      "consume_item",
      "claim_task",
      "set_gacha_count",
      "set_battle_pass_stage",
      "preset_pack",
      "upgrade_building",
      "unlock_beach",
      "complete_guide",
    ],
    allowedProtoCategories: ["ALL"],
  },
  guild_captain: {
    code: "guild_captain",
    name: "夺宝小队队长 (Territory Captain)",
    badgeColor: "sky",
    description: "除常规海岛经营、蘑菇孵化、贸易船与雷达外，拥有争夺战(TerritoryWar)创建小队、报名参赛、开启领地护盾与分配仓库奖励权限",
    allowedMenus: [
      "overview",
      "island",
      "cultivate",
      "expedition",
      "contest",
      "activity",
      "uniapp_arch",
    ],
    allowedGmActions: [],
    allowedProtoCategories: ["PLAYER", "LAND", "CULTIVATE", "SHIP_RADAR", "BOX_MINE", "CONTEST_CAPTAIN", "ACTIVITY"],
  },
  island_player: {
    code: "island_player",
    name: "暮光岛主 (Island Player)",
    badgeColor: "violet",
    description: "标准玩家视角：可体验海岛生产建筑、蘑菇精孵化/合作繁育、沙滩营地助威、晶矿采集、贸易船与雷达派遣、小队参战及签到战令活动",
    allowedMenus: [
      "overview",
      "island",
      "cultivate",
      "expedition",
      "contest",
      "activity",
      "uniapp_arch",
    ],
    allowedGmActions: [],
    allowedProtoCategories: ["PLAYER", "LAND", "CULTIVATE", "SHIP_RADAR", "BOX_MINE", "CONTEST_MEMBER", "ACTIVITY"],
  },
};

export interface MenuEntry {
  key: string;
  label: string;
  subLabel: string;
  sourceModule: string;
  uniAppRoute: string;
  minRoles: RoleCode[];
}

export const MENU_CATALOG: MenuEntry[] = [
  {
    key: "overview",
    label: "逆向分析与架构总览",
    subLabel: "Subject Project Spec & Architecture",
    sourceModule: "Env.ts / GameModules.ts / 解包工具",
    uniAppRoute: "/pages/index/index",
    minRoles: ["super_admin", "gm_operator", "guild_captain", "island_player"],
  },
  {
    key: "island",
    label: "暮光海岛·主岛经营",
    subLabel: "LandModule / BuildsManager / Prosperity",
    sourceModule: "LandModule.ts & BuildsManager.ts",
    uniAppRoute: "/pages/index/index",
    minRoles: ["super_admin", "gm_operator", "guild_captain", "island_player"],
  },
  {
    key: "cultivate",
    label: "蘑菇孵化屋·图鉴繁育",
    subLabel: "Cultivate / MrBook / BreedFriend",
    sourceModule: "CultivateManager.ts & MrBookManager.ts",
    uniAppRoute: "/pages/cultivate/index",
    minRoles: ["super_admin", "gm_operator", "guild_captain", "island_player"],
  },
  {
    key: "expedition",
    label: "黄金沙滩·晶矿·远航雷达",
    subLabel: "BoxModule / BoxMine / Ship / Radar",
    sourceModule: "BoxModule.ts & ShipManager.ts & RadarModule.ts",
    uniAppRoute: "/pages/beach/index",
    minRoles: ["super_admin", "gm_operator", "guild_captain", "island_player"],
  },
  {
    key: "contest",
    label: "海岛争夺战·排行榜",
    subLabel: "BoxContestModule / TerritoryWar / Rank",
    sourceModule: "BoxContestModule.ts & ContestModule.ts",
    uniAppRoute: "/pages/contest/index",
    minRoles: ["super_admin", "gm_operator", "guild_captain", "island_player"],
  },
  {
    key: "activity",
    label: "活动中心·战令·商城背包",
    subLabel: "BattlePass / GrowthFund / SignIn / Shop",
    sourceModule: "ActivityManager.ts & BattlePassManager.ts",
    uniAppRoute: "/pages/activity/index",
    minRoles: ["super_admin", "gm_operator", "guild_captain", "island_player"],
  },
  {
    key: "gm_console",
    label: "GM调试台 (DebugGmPanel)",
    subLabel: "/admin/v2/user_gm_item/* 实时指令",
    sourceModule: "DebugGmPanel.ts & BuyItemGmPanel.ts",
    uniAppRoute: "/pages/gm/index",
    minRoles: ["super_admin", "gm_operator"],
  },
  {
    key: "admin_system",
    label: "后台管理·Luban表与解包库",
    subLabel: "玩家管理 / 244配置表 / 解包工具登记",
    sourceModule: "TablesManager.ts & 解包工具/_registry",
    uniAppRoute: "/pages/gm/index",
    minRoles: ["super_admin", "gm_operator"],
  },
  {
    key: "uniapp_arch",
    label: "UniApp 工程架构与源码树",
    subLabel: "跨端小程序工程预览与一键验证",
    sourceModule: "uniapp-muguang-haidao/*",
    uniAppRoute: "/pages/index/index",
    minRoles: ["super_admin", "gm_operator", "guild_captain", "island_player"],
  },
];

// Exact GM Preset Packs extracted from DebugGmPanel.ts (_e, ye, Te, Me, ve)
export const GM_PRESET_PACKS: Record<
  string,
  { name: string; desc: string; items: { itemId: number; itemName: string; itemCount: number }[] }
> = {
  grad_pack: {
    name: "毕业大礼包 (DebugGmPanel._e)",
    desc: "还原 DebugGmPanel.ts 中 nodeBtnItemAll 预设：发放菇菇币、体力、木材、晶矿、孵化露珠与沙滩建材",
    items: [
      { itemId: 2, itemName: "菇菇币 (Coin)", itemCount: 500000 },
      { itemId: 4, itemName: "海岛体力 (Energy)", itemCount: 500 },
      { itemId: 501, itemName: "极速建造沙漏", itemCount: 10 },
      { itemId: 502, itemName: "暮光原木 (Wood)", itemCount: 5000 },
      { itemId: 503, itemName: "深渊晶矿 (Ore)", itemCount: 5000 },
      { itemId: 4006, itemName: "晨曦孵化露珠", itemCount: 50 },
      { itemId: 4007, itemName: "黄金沙滩建材包", itemCount: 20000 },
      { itemId: 5002, itemName: "传说蘑菇基因结晶", itemCount: 100 },
    ],
  },
  mushroom_pack: {
    name: "蘑菇孵化礼包 (DebugGmPanel.Te)",
    desc: "还原 DebugGmPanel.ts 中 nodeBtnMushroomGift：发放高阶孵化露珠与基因结晶",
    items: [
      { itemId: 4006, itemName: "晨曦孵化露珠", itemCount: 100 },
      { itemId: 5002, itemName: "传说蘑菇基因结晶", itemCount: 50 },
      { itemId: 3, itemName: "暮光钻石 (Diamond)", itemCount: 880 },
    ],
  },
  radar_pack: {
    name: "雷达任务礼包 (DebugGmPanel.Me)",
    desc: "还原 DebugGmPanel.ts 中 nodeBtnRadarGift (itemId 3101~3204)：批量发放海域雷达信标",
    items: [
      { itemId: 3101, itemName: "海域雷达信标", itemCount: 500 },
      { itemId: 4, itemName: "海岛体力 (Energy)", itemCount: 200 },
    ],
  },
  beach_pack: {
    name: "沙滩升级礼包 (DebugGmPanel.ve)",
    desc: "还原 DebugGmPanel.ts 中 nodeBtnBoxLvlUpgrade (itemId 4000~4025)：发放黄金沙滩建材与护盾",
    items: [
      { itemId: 4007, itemName: "黄金沙滩建材包", itemCount: 50000 },
      { itemId: 11, itemName: "领地护盾卡 (Shield)", itemCount: 10 },
    ],
  },
};
