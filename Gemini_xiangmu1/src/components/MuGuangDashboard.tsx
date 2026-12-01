"use client";

import React, { useState, useEffect, useCallback } from "react";

interface Player {
  id: number;
  uid: string;
  openId: string;
  nickName: string;
  avatar: string;
  role: string;
  userLevel: number;
  userExp: number;
  star: number;
  coin: number;
  diamond: number;
  energy: number;
  waterCoin: number;
  prosperity: number;
  mrCapacity: number;
  gachaCount: number;
  gachaLevel: number;
  beachLevel: number;
  battlePassStage: number;
  battlePassExp: number;
  signInDays: number;
  guideCompleted: boolean;
  envCode: string;
  status: number;
}

interface Mushroom {
  id: number;
  mrUid: string;
  ownerUid: string;
  cfgId: number;
  name: string;
  rare: string;
  mrType: string;
  level: number;
  stars: number;
  score: number;
  toxicity: number;
  delicious: number;
  nutrition: number;
  themeName: string;
  assignedSlot: string;
  tiredState: string;
  codexUnlocked: boolean;
}

interface IslandBuilding {
  id: number;
  buildingUid: string;
  buildingCfgId: number;
  name: string;
  areaCode: string;
  slotIndex: number;
  level: number;
  maxLevel: number;
  unlocked: boolean;
  outputItemId: number;
  outputPerHour: number;
  unclaimedOutput: number;
  workerMrUid: string;
  prosperityBonus: number;
}

interface PlayerItem {
  id: number;
  itemId: number;
  itemName: string;
  category: string;
  quality: string;
  count: number;
  description: string;
}

interface ExpeditionTask {
  id: number;
  taskUid: string;
  taskModule: string;
  title: string;
  difficulty: string;
  status: string;
  dispatchedMrUid: string;
  requiredScore: number;
  rewardItemId: number;
  rewardItemName: string;
  rewardCount: number;
  assistCount: number;
  finishAt: string;
}

interface TerritoryWarTeam {
  id: number;
  teamCode: string;
  periodId: string;
  teamName: string;
  captainUid: string;
  captainName: string;
  stage: string;
  memberCount: number;
  maxMembers: number;
  campPower: number;
  warehouseScore: number;
  plunderCount: number;
  shieldActive: boolean;
  rankPosition: number;
}

interface LubanConfig {
  id: number;
  tableName: string;
  moduleGroup: string;
  recordCount: number;
  versionHash: string;
  sampleJson: string;
  description: string;
}

interface GmAuditLog {
  id: number;
  operatorUid: string;
  operatorRole: string;
  targetUid: string;
  gmCommand: string;
  endpoint: string;
  payloadJson: string;
  resultStatus: string;
  resultMessage: string;
  createdAt: string;
}

interface UnpackTool {
  id: number;
  toolId: string;
  name: string;
  category: string;
  platform: string;
  version: string;
  status: string;
  targetAppId: string;
  authBoundary: string;
  commandTemplate: string;
}

interface MenuEntry {
  key: string;
  label: string;
  subLabel: string;
  sourceModule: string;
  uniAppRoute: string;
  minRoles: string[];
}

interface UniAppFile {
  path: string;
  relativePath: string;
  size: number;
  content: string;
}

export default function MuGuangDashboard() {
  const [activeUid, setActiveUid] = useState<string>("10086001");
  const [activeTab, setActiveTab] = useState<string>("overview");
  const [loading, setLoading] = useState<boolean>(true);
  const [busyAction, setBusyAction] = useState<string>("");
  const [banner, setBanner] = useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>({
    type: "info",
    text: "已加载暮光海岛 (wx40672c6f884bb771 · Build v223) 全栈逆向工程与 PostgreSQL 实时状态",
  });

  const [stateData, setStateData] = useState<{
    currentPlayer: Player | null;
    players: Player[];
    roleInfo: {
      code: string;
      name: string;
      description: string;
      allowedMenus: string[];
      allowedGmActions: string[];
    } | null;
    accessibleMenus: MenuEntry[];
    allMenus: MenuEntry[];
    gmPresetPacks: Record<
      string,
      { name: string; desc: string; items: { itemId: number; itemName: string; itemCount: number }[] }
    >;
    mushrooms: Mushroom[];
    buildings: IslandBuilding[];
    items: PlayerItem[];
    tasks: ExpeditionTask[];
    teams: TerritoryWarTeam[];
    lubanConfigs: LubanConfig[];
    gmAuditLogs: GmAuditLog[];
    unpackRegistryTools: UnpackTool[];
  }>({
    currentPlayer: null,
    players: [],
    roleInfo: null,
    accessibleMenus: [],
    allMenus: [],
    gmPresetPacks: {},
    mushrooms: [],
    buildings: [],
    items: [],
    tasks: [],
    teams: [],
    lubanConfigs: [],
    gmAuditLogs: [],
    unpackRegistryTools: [],
  });

  // Filters & Forms
  const [rareFilter, setRareFilter] = useState<string>("ALL");
  const [redeemCode, setRedeemCode] = useState<string>("MUGUANG223");
  const [gmTargetUid, setGmTargetUid] = useState<string>("10086001");
  const [gmItemId, setGmItemId] = useState<string>("4006");
  const [gmItemCount, setGmItemCount] = useState<string>("100");
  const [gmGachaCount, setGmGachaCount] = useState<string>("200");
  const [gmBpStage, setGmBpStage] = useState<string>("25");
  const [loginTokenResult, setLoginTokenResult] = useState<string>("");

  // New Unpack Tool Form
  const [newToolId, setNewToolId] = useState<string>("WX-VERIFY-007");
  const [newToolName, setNewToolName] = useState<string>("Subpackage-Script-AST-Analyzer");
  const [newToolCategory, setNewToolCategory] = useState<string>("03_API调试");
  const [newToolPlatform, setNewToolPlatform] = useState<string>("微信小程序");
  const [newToolVersion, setNewToolVersion] = useState<string>("v1.0.0");
  const [newToolCmd, setNewToolCmd] = useState<string>(
    "node tools/ast-proto-scan.js --input _subpackages_script_/game.js --appId <APP_ID>"
  );

  // UniApp Explorer State
  const [uniFiles, setUniFiles] = useState<UniAppFile[]>([]);
  const [selectedUniFile, setSelectedUniFile] = useState<string>("pages/index/index.vue");
  const [uniSimPage, setUniSimPage] = useState<string>("index");

  const fetchState = useCallback(async (uidOverride?: string) => {
    const target = uidOverride || activeUid;
    try {
      const res = await fetch(`/api/state?uid=${encodeURIComponent(target)}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (json.ok) {
        setStateData({
          currentPlayer: json.currentPlayer,
          players: json.players || [],
          roleInfo: json.roleInfo,
          accessibleMenus: json.accessibleMenus || [],
          allMenus: json.allMenus || [],
          gmPresetPacks: json.gmPresetPacks || {},
          mushrooms: json.mushrooms || [],
          buildings: json.buildings || [],
          items: json.items || [],
          tasks: json.tasks || [],
          teams: json.teams || [],
          lubanConfigs: json.lubanConfigs || [],
          gmAuditLogs: json.gmAuditLogs || [],
          unpackRegistryTools: json.unpackRegistryTools || [],
        });
      }
    } catch (e) {
      setBanner({
        type: "error",
        text: `状态同步失败: ${e instanceof Error ? e.message : "Network error"}`,
      });
    } finally {
      setLoading(false);
    }
  }, [activeUid]);

  const fetchUniFiles = useCallback(async () => {
    try {
      const res = await fetch("/api/uniapp-files", { cache: "no-store" });
      const json = await res.json();
      if (json.ok && json.files) {
        setUniFiles(json.files);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchState(activeUid);
    fetchUniFiles();
  }, [activeUid, fetchState, fetchUniFiles]);

  // Ensure activeTab is permitted when switching role
  useEffect(() => {
    if (
      stateData.accessibleMenus.length > 0 &&
      !stateData.accessibleMenus.some((m) => m.key === activeTab)
    ) {
      setActiveTab("overview");
    }
  }, [stateData.accessibleMenus, activeTab]);

  const executeProto = async (proto: string, params: Record<string, unknown> = {}) => {
    setBusyAction(proto);
    try {
      const res = await fetch("/api/proto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ proto, uid: activeUid, params }),
      });
      const json = await res.json();
      setBanner({
        type: json.ok ? "success" : "error",
        text: json.message || `${proto} 执行完毕`,
      });
      await fetchState(activeUid);
    } catch (e) {
      setBanner({
        type: "error",
        text: `协议请求异常: ${e instanceof Error ? e.message : "Unknown"}`,
      });
    } finally {
      setBusyAction("");
    }
  };

  const executeGm = async (gmCommand: string, payload: Record<string, unknown> = {}) => {
    setBusyAction(gmCommand);
    try {
      const res = await fetch("/api/admin/gm", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ad_sec_v2: "osi-dhf0eiw-bg0iwbsoidiv-hap0weihfpiajsdlkfjals_dfoisoiadfh",
        },
        body: JSON.stringify({
          operatorUid: activeUid,
          targetUid: gmTargetUid,
          gmCommand,
          payload,
        }),
      });
      const json = await res.json();
      setBanner({
        type: json.ok ? "success" : "error",
        text: json.message || `${gmCommand} 执行完毕`,
      });
      await fetchState(activeUid);
    } catch (e) {
      setBanner({
        type: "error",
        text: `GM指令异常: ${e instanceof Error ? e.message : "Unknown"}`,
      });
    } finally {
      setBusyAction("");
    }
  };

  const handleTestLoginApi = async () => {
    setBusyAction("login_api");
    try {
      const res = await fetch("/api/user/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uid: activeUid,
          gameId: "688ae3e6c9a7d5abbc4e8afb",
          platform: 999,
          code: `wx_login_${activeUid}`,
        }),
      });
      const json = await res.json();
      setLoginTokenResult(JSON.stringify(json, null, 2));
      setBanner({
        type: "success",
        text: `POST /api/user/login 鉴权成功！已签发令牌: ${json?.data?.token}`,
      });
    } finally {
      setBusyAction("");
    }
  };

  const handleResetSeed = async () => {
    setBusyAction("reset_seed");
    try {
      const res = await fetch("/api/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset_seed" }),
      });
      const json = await res.json();
      setBanner({
        type: json.ok ? "info" : "error",
        text: json.message || "已重置种子数据",
      });
      await fetchState(activeUid);
    } finally {
      setBusyAction("");
    }
  };

  const handleUpdatePlayerRole = async (uid: string, role: string) => {
    setBusyAction(`role_${uid}`);
    try {
      const res = await fetch("/api/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_player_role", uid, role }),
      });
      const json = await res.json();
      setBanner({
        type: json.ok ? "success" : "error",
        text: json.message,
      });
      await fetchState(activeUid);
    } finally {
      setBusyAction("");
    }
  };

  const p = stateData.currentPlayer;
  const filteredMushrooms = stateData.mushrooms.filter((m) =>
    rareFilter === "ALL" ? true : m.rare === rareFilter
  );
  const currentUniFileObj =
    uniFiles.find((f) => f.relativePath === selectedUniFile) || uniFiles[0];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Identity & Resource Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-900/95 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-600 text-2xl shadow-lg shadow-amber-500/20">
                🏝️
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-lg font-bold tracking-tight text-white">
                    暮光海岛 (MuGuangHaiDao) 全栈系统与逆向工程中枢
                  </h1>
                  <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-semibold text-amber-300 border border-amber-500/30">
                    wx40672c6f884bb771 · v223
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  Source: Mack-top/MuGuangHaiDao_new · Cocos 3.8.4 (1,085 Modules / 244 Luban GD* Tables) + Next.js + Drizzle PostgreSQL + UniApp
                </p>
              </div>
            </div>

            {/* Active Account & RBAC Role Switcher */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-xl bg-slate-800/90 p-1 border border-slate-700">
                <span className="px-2 text-xs text-slate-400">当前登录账号/角色:</span>
                {stateData.players.map((plr) => {
                  const isCurrent = plr.uid === activeUid;
                  return (
                    <button
                      key={plr.uid}
                      onClick={() => {
                        setActiveUid(plr.uid);
                        setGmTargetUid(plr.uid);
                      }}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                        isCurrent
                          ? "bg-amber-500 text-slate-950 font-bold shadow"
                          : "text-slate-300 hover:bg-slate-700"
                      }`}
                    >
                      {plr.avatar} {plr.nickName}
                      <span className="ml-1 opacity-75">[{plr.role}]</span>
                    </button>
                  );
                })}
              </div>

              <button
                onClick={handleResetSeed}
                disabled={busyAction === "reset_seed"}
                className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition"
              >
                🔄 重置v223种子数据
              </button>
            </div>
          </div>

          {/* Real-Time PlayerData Currency & Status Strip */}
          {p && (
            <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-950/90 p-2.5 border border-slate-800 sm:grid-cols-4 lg:grid-cols-8">
              <div className="flex items-center gap-2 px-2">
                <span className="text-lg">👑</span>
                <div>
                  <div className="text-[11px] text-slate-400">等级 / 权限角色</div>
                  <div className="text-xs font-bold text-white">
                    Lv.{p.userLevel} · {p.role}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 px-2">
                <span className="text-lg">🏛️</span>
                <div>
                  <div className="text-[11px] text-slate-400">海岛繁荣度 (Prosperity)</div>
                  <div className="text-xs font-bold text-amber-400">
                    {p.prosperity.toLocaleString()}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 px-2">
                <span className="text-lg">⭐</span>
                <div>
                  <div className="text-[11px] text-slate-400">星星 (ITEM_STAR #1)</div>
                  <div className="text-xs font-bold text-yellow-300">
                    {p.star.toLocaleString()}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 px-2">
                <span className="text-lg">🪙</span>
                <div>
                  <div className="text-[11px] text-slate-400">菇菇币 (ITEM_COIN #2)</div>
                  <div className="text-xs font-bold text-emerald-400">
                    {p.coin.toLocaleString()}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 px-2">
                <span className="text-lg">💎</span>
                <div>
                  <div className="text-[11px] text-slate-400">钻石 (DIAMOND #3)</div>
                  <div className="text-xs font-bold text-sky-400">
                    {p.diamond.toLocaleString()}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 px-2">
                <span className="text-lg">⚡</span>
                <div>
                  <div className="text-[11px] text-slate-400">海岛体力 (ENERGY #4)</div>
                  <div className="text-xs font-bold text-lime-400">
                    {p.energy} / 500
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 px-2">
                <span className="text-lg">🏖️</span>
                <div>
                  <div className="text-[11px] text-slate-400">黄金沙滩 (BeachPopulation)</div>
                  <div className="text-xs font-bold text-orange-300">
                    Lv.{p.beachLevel} / 38
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 px-2">
                <span className="text-lg">🏆</span>
                <div>
                  <div className="text-[11px] text-slate-400">赛季战令 (BattlePass)</div>
                  <div className="text-xs font-bold text-purple-300">
                    Stage {p.battlePassStage} / 30
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Live Feedback Toast Banner */}
          {banner && (
            <div
              className={`mt-2.5 flex items-center justify-between rounded-xl px-3.5 py-2 text-xs font-medium border ${
                banner.type === "success"
                  ? "bg-emerald-950/80 border-emerald-500/40 text-emerald-200"
                  : banner.type === "error"
                  ? "bg-rose-950/80 border-rose-500/40 text-rose-200"
                  : "bg-sky-950/80 border-sky-500/40 text-sky-200"
              }`}
            >
              <span>🔔 {banner.text}</span>
              <button
                onClick={() => setBanner(null)}
                className="ml-4 text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>
          )}

          {/* RBAC Filtered Navigation Tabs */}
          <nav className="mt-3 flex flex-wrap gap-1.5">
            {stateData.accessibleMenus.map((menu) => {
              const active = activeTab === menu.key;
              return (
                <button
                  key={menu.key}
                  onClick={() => setActiveTab(menu.key)}
                  className={`rounded-xl px-3 py-2 text-left transition ${
                    active
                      ? "bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-bold shadow-md"
                      : "bg-slate-800/80 text-slate-300 hover:bg-slate-800 border border-slate-700/70"
                  }`}
                >
                  <div className="text-xs">{menu.label}</div>
                  <div
                    className={`text-[10px] ${
                      active ? "text-slate-900" : "text-slate-400"
                    }`}
                  >
                    {menu.subLabel}
                  </div>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-7xl px-4 py-6">
        {loading ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-12 text-center text-slate-400">
            正在加载暮光海岛 (v223) 核心业务模块与数据库...
          </div>
        ) : (
          <>
            {/* TAB 1: OVERVIEW (Read-Only Analysis & Implementation Specification) */}
            {activeTab === "overview" && (
              <div className="space-y-6">
                <div className="grid gap-4 lg:grid-cols-3">
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 lg:col-span-2">
                    <h2 className="text-base font-bold text-amber-400">
                      1. 源仓库逆向分析报告 (Subject Project: Mack-top/MuGuangHaiDao_new)
                    </h2>
                    <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                      通过对源仓库 <code className="text-amber-300">暮光海岛/包体_wxapkg/222 & 223</code> 中的{" "}
                      <code className="text-amber-300">__WITHOUT_MULTI_PLUGINCODE__.wxapkg</code> (3.21MB) 与{" "}
                      <code className="text-amber-300">_subpackages_script_.wxapkg</code> (8.22MB) 进行{" "}
                      <code className="text-emerald-300">V1MMWX</code> 头部识别与{" "}
                      <code className="text-emerald-300">PBKDF2(wx40672c6f884bb771, &quot;saltiest&quot;, 1000)</code>{" "}
                      AES-256-CBC + XOR 解密还原，提取出完整业务架构：
                    </p>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl bg-slate-950 p-3.5 border border-slate-800">
                        <div className="text-xs font-bold text-sky-400">
                          核心引擎与包体参数 (settings.5683d.json)
                        </div>
                        <ul className="mt-2 space-y-1 text-xs text-slate-300">
                          <li>• 引擎版本: Cocos Creator 3.8.4 (wechatgame)</li>
                          <li>• 微信 AppID: <code className="text-amber-300">wx40672c6f884bb771</code></li>
                          <li>• 线上 GameID: <code className="text-amber-300">688ae3e6c9a7d5abbc4e8afb</code></li>
                          <li>• 虚拟模块总数: <strong className="text-white">1,085 个 TypeScript/JS 模块</strong></li>
                          <li>• 核心业务模块: <strong className="text-white">23 个 GameModules</strong></li>
                          <li>• Luban 配置表: <strong className="text-white">244 张 GD* 数据表</strong></li>
                        </ul>
                      </div>
                      <div className="rounded-xl bg-slate-950 p-3.5 border border-slate-800">
                        <div className="text-xs font-bold text-emerald-400">
                          网络协议与接口体系 (ProtocolDefMgr & LoginApi)
                        </div>
                        <ul className="mt-2 space-y-1 text-xs text-slate-300">
                          <li>• 登录鉴权: <code className="text-emerald-300">POST /user/login</code> & <code className="text-emerald-300">/api/client/login</code></li>
                          <li>• GM接口: <code className="text-emerald-300">POST /admin/v2/user_gm_item/*</code> (Header: <code className="text-amber-300">ad_sec_v2</code>)</li>
                          <li>• 账号管理: <code className="text-emerald-300">POST /admin/user/remove</code> (Header: <code className="text-amber-300">admin_secret</code>)</li>
                          <li>• Protobuf消息: <code className="text-sky-300">proto_com(303)</code> / <code className="text-sky-300">proto_c2s(501)</code> / <code className="text-sky-300">proto_s2c(1168)</code></li>
                          <li>• 业务协议枚举: 182 项 <code className="text-amber-300">ProtoDef</code> 双向指令</li>
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* Live LoginApi.ts Endpoint Verification Card */}
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
                    <h3 className="text-sm font-bold text-emerald-400">
                      🔐 LoginApi.ts 登录鉴权验证
                    </h3>
                    <p className="mt-1 text-xs text-slate-400">
                      直接调用逆向还原的 <code className="text-slate-200">POST /api/user/login</code> 接口验证当前选中角色的鉴权响应：
                    </p>
                    <button
                      onClick={handleTestLoginApi}
                      disabled={busyAction === "login_api"}
                      className="mt-3 w-full rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition"
                    >
                      ⚡ 触发 LoginApi.wxLogin ({activeUid})
                    </button>
                    {loginTokenResult ? (
                      <pre className="mt-3 max-h-44 overflow-auto rounded-xl bg-slate-950 p-3 text-[11px] text-emerald-300 border border-slate-800">
                        {loginTokenResult}
                      </pre>
                    ) : (
                      <div className="mt-3 rounded-xl bg-slate-950 p-3 text-xs text-slate-400 border border-slate-800">
                        点击上方按钮测试 <code className="text-amber-300">/api/user/login</code>，返回{" "}
                        <code>uid</code>, <code>openId</code>, <code>token</code>, <code>expireMs</code>。
                      </div>
                    )}
                  </div>
                </div>

                {/* Role-to-Menu Permission Control Matrix */}
                <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-amber-400">
                        2. 权限控制模型与角色-菜单映射矩阵 (RBAC Role-to-Menu Matrix)
                      </h3>
                      <p className="text-xs text-slate-400">
                        当前角色：<strong className="text-white">{stateData.roleInfo?.name}</strong> — {stateData.roleInfo?.description}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400">
                          <th className="py-2 pr-4">模块菜单 (Menu)</th>
                          <th className="py-2 pr-4">源工程模块 (GameModules.ts)</th>
                          <th className="py-2 pr-4">UniApp 路由 (pages.json)</th>
                          <th className="py-2 px-2 text-center">super_admin</th>
                          <th className="py-2 px-2 text-center">gm_operator</th>
                          <th className="py-2 px-2 text-center">guild_captain</th>
                          <th className="py-2 px-2 text-center">island_player</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {stateData.allMenus.map((m) => (
                          <tr key={m.key} className="hover:bg-slate-800/40">
                            <td className="py-2.5 pr-4 font-semibold text-white">
                              {m.label}
                            </td>
                            <td className="py-2.5 pr-4 text-slate-300 font-mono text-[11px]">
                              {m.sourceModule}
                            </td>
                            <td className="py-2.5 pr-4 text-sky-400 font-mono text-[11px]">
                              {m.uniAppRoute}
                            </td>
                            {(["super_admin", "gm_operator", "guild_captain", "island_player"] as const).map(
                              (r) => (
                                <td key={r} className="py-2.5 px-2 text-center">
                                  {m.minRoles.includes(r) ? (
                                    <span className="inline-block rounded bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                                      ✓ 允许
                                    </span>
                                  ) : (
                                    <span className="inline-block rounded bg-rose-500/20 px-2 py-0.5 text-[11px] text-rose-300">
                                      ✕ 拦截
                                    </span>
                                  )}
                                </td>
                              )
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: ISLAND BUILDINGS (LandModule & BuildsManager) */}
            {activeTab === "island" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900 p-4">
                  <div>
                    <h2 className="text-base font-bold text-amber-400">
                      🏝️ 暮光海岛·主岛生产建筑与扩建系统 (LandModule.ts & BuildsManager.ts)
                    </h2>
                    <p className="text-xs text-slate-400">
                      对应配置表 <code className="text-slate-200">GDBuilding</code>,{" "}
                      <code className="text-slate-200">GDBuildingLevel</code>,{" "}
                      <code className="text-slate-200">GDProsperity</code> · 支持实时收取产出与升级建筑
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {stateData.buildings.map((bld) => (
                    <div
                      key={bld.buildingUid}
                      className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/90 p-4 hover:border-amber-500/40 transition"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="rounded-lg bg-amber-500/15 px-2 py-0.5 text-[11px] font-mono font-semibold text-amber-300">
                            #{bld.buildingCfgId} · {bld.areaCode}
                          </span>
                          <span className="text-xs font-bold text-sky-400">
                            Lv.{bld.level} / {bld.maxLevel}
                          </span>
                        </div>
                        <h3 className="mt-2 text-sm font-bold text-white">
                          {bld.name}
                        </h3>
                        <div className="mt-3 space-y-1.5 rounded-xl bg-slate-950 p-3 text-xs text-slate-300 border border-slate-800/80">
                          <div className="flex justify-between">
                            <span className="text-slate-400">小时产能:</span>
                            <span className="font-semibold text-emerald-400">
                              +{bld.outputPerHour.toLocaleString()}/h (Item #{bld.outputItemId})
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">待收取产出:</span>
                            <span className="font-bold text-amber-300">
                              {bld.unclaimedOutput.toLocaleString()}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">繁荣度加成:</span>
                            <span className="text-purple-300">+{bld.prosperityBonus}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">驻扎蘑菇精:</span>
                            <span className="font-mono text-[11px] text-sky-300">
                              {bld.workerMrUid || "未指派"}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-2">
                        <button
                          onClick={() =>
                            executeProto("CollectProductionBuilding", {
                              buildingUid: bld.buildingUid,
                            })
                          }
                          disabled={busyAction !== ""}
                          className="rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition"
                        >
                          🌾 收取产出
                        </button>
                        <button
                          onClick={() =>
                            executeProto("ProductionBuildingLevelUp", {
                              buildingUid: bld.buildingUid,
                            })
                          }
                          disabled={busyAction !== ""}
                          className="rounded-xl bg-sky-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400 transition"
                        >
                          ⬆️ 升级建筑
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 3: CULTIVATE & MUSHROOM CODEX (CultivateManager & MrBookManager) */}
            {activeTab === "cultivate" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
                  <div>
                    <h2 className="text-base font-bold text-amber-400">
                      🥚 露珠蘑菇孵化屋与基因繁育图鉴 (CultivateManager.ts & MrBookManager.ts)
                    </h2>
                    <p className="mt-1 text-xs text-slate-400">
                      孵化屋等级: <strong className="text-white">Lv.{p?.gachaLevel}</strong> · 累计孵化:{" "}
                      <strong className="text-amber-300">{p?.gachaCount} 次</strong> · 蘑菇容量:{" "}
                      <strong className="text-emerald-300">
                        {stateData.mushrooms.length} / {p?.mrCapacity}
                      </strong>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {(["ALL", "UR", "SSR", "SR", "R"] as const).map((r) => (
                      <button
                        key={r}
                        onClick={() => setRareFilter(r)}
                        className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                          rareFilter === r
                            ? "bg-amber-500 text-slate-950"
                            : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                        }`}
                      >
                        {r === "ALL" ? "全部品质" : `${r} 品质`}
                      </button>
                    ))}
                    <button
                      onClick={() => executeProto("MushroomGachaDraw")}
                      disabled={busyAction !== ""}
                      className="rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-lg hover:opacity-95 transition"
                    >
                      ✨ 消耗10露珠孵化蘑菇精 (MushroomGachaDraw)
                    </button>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredMushrooms.map((mr) => (
                    <div
                      key={mr.mrUid}
                      className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span
                            className={`rounded-lg px-2.5 py-0.5 text-xs font-extrabold ${
                              mr.rare === "UR"
                                ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                                : mr.rare === "SSR"
                                ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                                : "bg-sky-500/20 text-sky-300 border border-sky-500/40"
                            }`}
                          >
                            {mr.rare} · {mr.mrType}
                          </span>
                          <span className="text-xs font-mono text-slate-400">
                            cfgId: #{mr.cfgId}
                          </span>
                        </div>
                        <div className="mt-2 flex items-baseline justify-between">
                          <h3 className="text-base font-bold text-white">
                            🍄 {mr.name}
                          </h3>
                          <span className="text-xs font-bold text-amber-400">
                            Lv.{mr.level} · {"★".repeat(mr.stars)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-400">
                          外观套装: <span className="text-slate-200">{mr.themeName}</span> · 驻扎:{" "}
                          <span className="text-sky-300">{mr.assignedSlot}</span>
                        </p>

                        {/* Three-Dimensional Attributes from TablesManager.ts */}
                        <div className="mt-3 grid grid-cols-4 gap-1.5 rounded-xl bg-slate-950 p-2.5 text-center border border-slate-800">
                          <div>
                            <div className="text-[10px] text-slate-400">综合评分</div>
                            <div className="text-xs font-bold text-amber-400">
                              {mr.score}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-slate-400">毒性(Tox)</div>
                            <div className="text-xs font-semibold text-purple-300">
                              {mr.toxicity}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-slate-400">美味(Del)</div>
                            <div className="text-xs font-semibold text-rose-300">
                              {mr.delicious}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-slate-400">营养(Nut)</div>
                            <div className="text-xs font-semibold text-emerald-300">
                              {mr.nutrition}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 flex gap-2">
                        <button
                          onClick={() =>
                            executeProto("Cultivate", { mrUid: mr.mrUid })
                          }
                          disabled={busyAction !== ""}
                          className="flex-1 rounded-xl bg-violet-500 px-3 py-2 text-xs font-bold text-white hover:bg-violet-400 transition"
                        >
                          🧬 培育升星 (Cultivate)
                        </button>
                        <button
                          onClick={() =>
                            executeProto("DecomposeMushroom", { mrUid: mr.mrUid })
                          }
                          disabled={busyAction !== ""}
                          className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-300 hover:bg-rose-950 hover:text-rose-200 transition"
                        >
                          🍃 放生回收
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 4: EXPEDITION, GOLDEN BEACH, CRYSTAL MINE, TRADE SHIP & RADAR */}
            {activeTab === "expedition" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
                  <div>
                    <h2 className="text-base font-bold text-amber-400">
                      🏖️ 黄金沙滩营地 · 深渊晶矿 · 远洋贸易船 · 海域雷达 (Box / BoxMine / Ship / Radar)
                    </h2>
                    <p className="mt-1 text-xs text-slate-400">
                      当前黄金沙滩人口等级 (<code className="text-slate-200">GDBeachPopulation</code>):{" "}
                      <strong className="text-amber-300">Lv.{p?.beachLevel} / 38</strong> · 升级消耗黄金沙滩建材包 (#4007)
                    </p>
                  </div>
                  <button
                    onClick={() => executeProto("BoxUpgradeBeach")}
                    disabled={busyAction !== ""}
                    className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition"
                  >
                    🏖️ 升级黄金沙滩人口 (BoxUpgradeBeach)
                  </button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {stateData.tasks.map((tsk) => (
                    <div
                      key={tsk.taskUid}
                      className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/90 p-4"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="rounded-lg bg-sky-500/20 px-2.5 py-0.5 text-xs font-bold text-sky-300">
                            {tsk.taskModule} · {tsk.difficulty}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              tsk.status === "CAN_CLAIM"
                                ? "bg-emerald-500/20 text-emerald-300"
                                : "bg-amber-500/20 text-amber-300"
                            }`}
                          >
                            {tsk.status}
                          </span>
                        </div>
                        <h3 className="mt-2.5 text-sm font-bold text-white">
                          {tsk.title}
                        </h3>
                        <div className="mt-3 space-y-1 rounded-xl bg-slate-950 p-3 text-xs text-slate-300 border border-slate-800">
                          <div className="flex justify-between">
                            <span className="text-slate-400">派遣蘑菇精:</span>
                            <span className="font-mono text-sky-300">
                              {tsk.dispatchedMrUid} (需评分 ≥{tsk.requiredScore})
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">完成奖励:</span>
                            <span className="font-bold text-amber-300">
                              {tsk.rewardItemName} ×{tsk.rewardCount.toLocaleString()}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">好友助威次数:</span>
                            <span className="text-emerald-300">
                              {tsk.assistCount} 次 ({tsk.finishAt})
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-2">
                        <button
                          onClick={() =>
                            executeProto("BoxCheerAssist", { taskUid: tsk.taskUid })
                          }
                          disabled={busyAction !== ""}
                          className="rounded-xl bg-sky-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400 transition"
                        >
                          📣 派遣/好友助威
                        </button>
                        <button
                          onClick={() =>
                            executeProto("ClaimTaskReward", { taskUid: tsk.taskUid })
                          }
                          disabled={busyAction !== ""}
                          className="rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition"
                        >
                          🎁 领取奖励
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 5: TERRITORY WAR / BOX CONTEST & LEADERBOARD */}
            {activeTab === "contest" && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
                  <h2 className="text-base font-bold text-amber-400">
                    ⚔️ 海岛争夺战与夺宝仓库分红系统 (BoxContestModule.ts & ProtocolDefMgr.TerritoryWarResultCode)
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    当前赛季期次: <strong className="text-white">S223_2026_W48</strong> · 普通队员可执行「奇袭夺宝」，而「开启/关闭领地护盾」与「发放仓库分红」受{" "}
                    <code className="text-amber-300">TerritoryWarResultNotCaptain</code> 权限保护（需队长{" "}
                    <code>guild_captain</code> 或管理员身份）。
                  </p>
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                  {stateData.teams.map((team) => (
                    <div
                      key={team.teamCode}
                      className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500 text-xs font-black text-slate-950">
                            #{team.rankPosition}
                          </span>
                          <div>
                            <h3 className="text-sm font-bold text-white">
                              {team.teamName}
                            </h3>
                            <div className="text-[11px] text-slate-400">
                              队长: {team.captainName} ({team.captainUid}) · 成员 {team.memberCount}/{team.maxMembers}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${
                            team.shieldActive
                              ? "bg-sky-500/20 text-sky-300 border border-sky-500/40"
                              : "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                          }`}
                        >
                          {team.shieldActive ? "🛡️ 领地护盾保护中" : "⚠️ 护盾已关闭"}
                        </span>
                      </div>

                      <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-950 p-3 text-center border border-slate-800">
                        <div>
                          <div className="text-[10px] text-slate-400">营地总战力</div>
                          <div className="text-xs font-bold text-sky-400">
                            {team.campPower.toLocaleString()}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">夺宝仓库积分</div>
                          <div className="text-xs font-bold text-amber-400">
                            {team.warehouseScore.toLocaleString()}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">成功奇袭次数</div>
                          <div className="text-xs font-bold text-emerald-400">
                            {team.plunderCount} 次
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 grid grid-cols-3 gap-2">
                        <button
                          onClick={() =>
                            executeProto("TerritoryWarAction", {
                              teamCode: team.teamCode,
                              subAction: "plunder",
                            })
                          }
                          disabled={busyAction !== ""}
                          className="rounded-xl bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-500 transition"
                        >
                          ⚔️ 奇袭敌营 (+4600)
                        </button>
                        <button
                          onClick={() =>
                            executeProto("TerritoryWarAction", {
                              teamCode: team.teamCode,
                              subAction: "toggle_shield",
                            })
                          }
                          disabled={busyAction !== ""}
                          className="rounded-xl bg-sky-600 px-3 py-2 text-xs font-bold text-white hover:bg-sky-500 transition"
                        >
                          🛡️ 队长切换护盾
                        </button>
                        <button
                          onClick={() =>
                            executeProto("TerritoryWarAction", {
                              teamCode: team.teamCode,
                              subAction: "distribute_warehouse",
                            })
                          }
                          disabled={busyAction !== ""}
                          className="rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition"
                        >
                          💰 队长仓库分红
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 6: ACTIVITY CENTER, BATTLEPASS, SIGN-IN & WAREHOUSE */}
            {activeTab === "activity" && (
              <div className="space-y-6">
                <div className="grid gap-4 lg:grid-cols-3">
                  {/* Sign-In Card */}
                  <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
                    <h3 className="text-sm font-bold text-amber-400">
                      📅 七日海岛签到 (SignModule.ts & GDSignDaily)
                    </h3>
                    <p className="mt-1 text-xs text-slate-400">
                      当前累计签到进度: <strong className="text-white">{p?.signInDays} / 7 天</strong>
                    </p>
                    <button
                      onClick={() => executeProto("SignIn")}
                      disabled={busyAction !== ""}
                      className="mt-4 w-full rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition"
                    >
                      ✍️ 立即签到 (领 200钻石 + 20孵化露珠)
                    </button>
                  </div>

                  {/* BattlePass & BeachGrowthFund Card */}
                  <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
                    <h3 className="text-sm font-bold text-purple-400">
                      🏆 赛季通行证战令 (BattlePassManager.ts)
                    </h3>
                    <p className="mt-1 text-xs text-slate-400">
                      当前阶段: <strong className="text-white">Stage {p?.battlePassStage} / 30</strong> (经验:{" "}
                      {p?.battlePassExp})
                    </p>
                    <button
                      onClick={() => executeProto("ActivityClaimBattlePassReward")}
                      disabled={busyAction !== ""}
                      className="mt-4 w-full rounded-xl bg-purple-500 px-4 py-2.5 text-xs font-bold text-white hover:bg-purple-400 transition"
                    >
                      🎖️ 推进战令阶段并领取传说基因结晶
                    </button>
                  </div>

                  {/* Redeem Code Card */}
                  <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
                    <h3 className="text-sm font-bold text-sky-400">
                      🎁 礼包码兑换 (SettingModule.UseRedeemCode)
                    </h3>
                    <div className="mt-2 flex gap-2">
                      <input
                        value={redeemCode}
                        onChange={(e) => setRedeemCode(e.target.value)}
                        placeholder="输入礼包码"
                        className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
                      />
                      <button
                        onClick={() =>
                          executeProto("UseRedeemCode", { code: redeemCode })
                        }
                        disabled={busyAction !== ""}
                        className="rounded-xl bg-sky-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-400 transition"
                      >
                        兑换
                      </button>
                    </div>
                    <div className="mt-2 flex gap-1.5 text-[11px]">
                      {["MUGUANG223", "TWILIGHT888", "XIAOQIAO666"].map((c) => (
                        <button
                          key={c}
                          onClick={() => setRedeemCode(c)}
                          className="rounded bg-slate-800 px-2 py-0.5 text-slate-300 hover:text-amber-300"
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Warehouse Item Inventory (UIWarehousepanel.ts) */}
                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
                  <h3 className="text-sm font-bold text-amber-400">
                    🎒 海岛背包仓库与全量物资表 (UIWarehousepanel.ts & GDItem)
                  </h3>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {stateData.items.map((item) => (
                      <div
                        key={item.itemId}
                        className="rounded-xl border border-slate-800 bg-slate-950 p-3.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-mono text-amber-300">
                            ItemId #{item.itemId}
                          </span>
                          <span className="text-xs font-bold text-emerald-400">
                            ×{item.count.toLocaleString()}
                          </span>
                        </div>
                        <div className="mt-1.5 text-sm font-bold text-white">
                          {item.itemName}
                        </div>
                        <p className="mt-1 text-[11px] text-slate-400 leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 7: GM DEBUG CONSOLE (DebugGmPanel.ts) */}
            {activeTab === "gm_console" && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-amber-500/30 bg-slate-900 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-amber-400">
                        🛠️ GM 调试控制台 (逆向还原自 DebugGmPanel.ts & BuyItemGmPanel.ts)
                      </h2>
                      <p className="text-xs text-slate-400">
                        真实对接 <code className="text-emerald-300">POST /api/admin/v2/user_gm_item/&#123;action&#125;</code> · Header{" "}
                        <code className="text-amber-300">ad_sec_v2</code> 签名校验与 RBAC 审计日志记录
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-400">目标玩家 UID:</span>
                      <select
                        value={gmTargetUid}
                        onChange={(e) => setGmTargetUid(e.target.value)}
                        className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
                      >
                        {stateData.players.map((plr) => (
                          <option key={plr.uid} value={plr.uid}>
                            {plr.nickName} ({plr.uid} · {plr.role})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="mt-5 grid gap-4 lg:grid-cols-3">
                    {/* Single Item Add / Consume */}
                    <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                      <div className="text-xs font-bold text-sky-400">
                        1. 单项道具发放与扣除 (add_item / consume_item)
                      </div>
                      <div className="mt-3 space-y-2">
                        <div>
                          <label className="text-[11px] text-slate-400">道具 ItemId</label>
                          <select
                            value={gmItemId}
                            onChange={(e) => setGmItemId(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                          >
                            <option value="2">#2 菇菇币 (Coin)</option>
                            <option value="3">#3 暮光钻石 (Diamond)</option>
                            <option value="1">#1 海岛星星 (Star)</option>
                            <option value="4">#4 海岛体力 (Energy)</option>
                            <option value="4006">#4006 晨曦孵化露珠</option>
                            <option value="4007">#4007 黄金沙滩建材包</option>
                            <option value="3101">#3101 海域雷达信标</option>
                            <option value="5002">#5002 传说蘑菇基因结晶</option>
                            <option value="501">#501 极速建造沙漏</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[11px] text-slate-400">数量 (itemCount)</label>
                          <input
                            value={gmItemCount}
                            onChange={(e) => setGmItemCount(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <button
                            onClick={() =>
                              executeGm("add_item", {
                                itemId: Number(gmItemId),
                                itemCount: Number(gmItemCount),
                              })
                            }
                            className="rounded-lg bg-emerald-500 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                          >
                            ➕ 发放道具
                          </button>
                          <button
                            onClick={() =>
                              executeGm("consume_item", {
                                itemId: Number(gmItemId),
                                itemCount: Number(gmItemCount),
                              })
                            }
                            className="rounded-lg bg-rose-600 py-2 text-xs font-bold text-white hover:bg-rose-500"
                          >
                            ➖ 扣除道具
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* DebugGmPanel Preset Gift Packs (_e, Te, Me, ve) */}
                    <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                      <div className="text-xs font-bold text-amber-400">
                        2. DebugGmPanel 快捷预设礼包批量发放
                      </div>
                      <div className="mt-3 grid grid-cols-1 gap-2">
                        {Object.entries(stateData.gmPresetPacks).map(([key, pack]) => (
                          <button
                            key={key}
                            onClick={() => executeGm("preset_pack", { packKey: key })}
                            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-left hover:border-amber-500/50 transition"
                          >
                            <div className="text-xs font-bold text-white">
                              🎁 {pack.name}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {pack.desc}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Task Skip, Gacha Count, BattlePass Stage & Account Admin */}
                    <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                      <div className="text-xs font-bold text-purple-400">
                        3. 快捷业务流程修改 (任务/孵化次数/战令/沙滩)
                      </div>
                      <div className="mt-3 space-y-2.5">
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            onClick={() =>
                              executeGm("claim_task", { taskId: 10611 })
                            }
                            className="rounded-lg bg-slate-800 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
                          >
                            ⏭️ 跳过贸易船 (10611)
                          </button>
                          <button
                            onClick={() =>
                              executeGm("claim_task", { taskId: 10591 })
                            }
                            className="rounded-lg bg-slate-800 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
                          >
                            ⏭️ 跳过全部任务 (10591)
                          </button>
                        </div>

                        <div className="flex gap-2">
                          <input
                            value={gmGachaCount}
                            onChange={(e) => setGmGachaCount(e.target.value)}
                            className="w-24 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs"
                          />
                          <button
                            onClick={() =>
                              executeGm("set_gacha_count", {
                                gachaCount: Number(gmGachaCount),
                              })
                            }
                            className="flex-1 rounded-lg bg-sky-500 py-1.5 text-xs font-bold text-slate-950"
                          >
                            修改孵化次数 (set_gacha_count)
                          </button>
                        </div>

                        <div className="flex gap-2">
                          <input
                            value={gmBpStage}
                            onChange={(e) => setGmBpStage(e.target.value)}
                            className="w-24 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs"
                          />
                          <button
                            onClick={() =>
                              executeGm("set_battle_pass_stage", {
                                targetStage: Number(gmBpStage),
                              })
                            }
                            className="flex-1 rounded-lg bg-purple-500 py-1.5 text-xs font-bold text-white"
                          >
                            设置BattlePass阶段
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <button
                            onClick={() =>
                              executeGm("unlock_beach", { beachLevel: 38 })
                            }
                            className="rounded-lg bg-amber-500 py-1.5 text-xs font-bold text-slate-950"
                          >
                            🏖️ 解锁38级满级沙滩
                          </button>
                          <button
                            onClick={() => executeGm("remove_user", {})}
                            className="rounded-lg bg-rose-700 py-1.5 text-xs font-bold text-white"
                          >
                            🔒 账号冻结/恢复 (super_admin)
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* GM Audit Logs Table */}
                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
                  <h3 className="text-sm font-bold text-amber-400">
                    📜 GM 指令执行审计日志 (gm_audit_logs)
                  </h3>
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400">
                          <th className="py-2 pr-3">ID</th>
                          <th className="py-2 pr-3">执行人 (角色)</th>
                          <th className="py-2 pr-3">目标UID</th>
                          <th className="py-2 pr-3">GM指令 / Endpoint</th>
                          <th className="py-2 pr-3">状态</th>
                          <th className="py-2">执行结果详情</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {stateData.gmAuditLogs.map((log) => (
                          <tr key={log.id}>
                            <td className="py-2 pr-3 font-mono text-slate-400">
                              #{log.id}
                            </td>
                            <td className="py-2 pr-3">
                              {log.operatorUid}{" "}
                              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-amber-300">
                                {log.operatorRole}
                              </span>
                            </td>
                            <td className="py-2 pr-3 font-mono">{log.targetUid}</td>
                            <td className="py-2 pr-3 font-mono text-[11px] text-sky-300">
                              {log.endpoint}
                            </td>
                            <td className="py-2 pr-3">
                              <span
                                className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                                  log.resultStatus === "SUCCESS"
                                    ? "bg-emerald-500/20 text-emerald-300"
                                    : "bg-rose-500/20 text-rose-300"
                                }`}
                              >
                                {log.resultStatus}
                              </span>
                            </td>
                            <td className="py-2 text-slate-200">{log.resultMessage}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 8: ADMIN SYSTEM - PLAYER RBAC, LUBAN 244 TABLES & UNPACK REGISTRY */}
            {activeTab === "admin_system" && (
              <div className="space-y-6">
                {/* Player Role Management */}
                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
                  <h2 className="text-base font-bold text-amber-400">
                    👥 玩家账号与 RBAC 角色授权管理
                  </h2>
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400">
                          <th className="py-2 pr-4">UID</th>
                          <th className="py-2 pr-4">昵称</th>
                          <th className="py-2 pr-4">环境 (Env.ts)</th>
                          <th className="py-2 pr-4">等级 / 繁荣度</th>
                          <th className="py-2 pr-4">状态</th>
                          <th className="py-2">角色权限分配</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {stateData.players.map((plr) => (
                          <tr key={plr.uid}>
                            <td className="py-2.5 pr-4 font-mono text-amber-300">
                              {plr.uid}
                            </td>
                            <td className="py-2.5 pr-4 font-bold text-white">
                              {plr.avatar} {plr.nickName}
                            </td>
                            <td className="py-2.5 pr-4 font-mono text-sky-300">
                              {plr.envCode}
                            </td>
                            <td className="py-2.5 pr-4">
                              Lv.{plr.userLevel} · 繁荣度 {plr.prosperity.toLocaleString()}
                            </td>
                            <td className="py-2.5 pr-4">
                              {plr.status === 0 ? (
                                <span className="text-emerald-400 font-bold">正常</span>
                              ) : (
                                <span className="text-rose-400 font-bold">已冻结</span>
                              )}
                            </td>
                            <td className="py-2.5">
                              <div className="flex flex-wrap gap-1.5">
                                {(
                                  [
                                    "super_admin",
                                    "gm_operator",
                                    "guild_captain",
                                    "island_player",
                                  ] as const
                                ).map((r) => (
                                  <button
                                    key={r}
                                    onClick={() => handleUpdatePlayerRole(plr.uid, r)}
                                    disabled={busyAction === `role_${plr.uid}`}
                                    className={`rounded px-2 py-1 text-[11px] transition ${
                                      plr.role === r
                                        ? "bg-amber-500 text-slate-950 font-bold"
                                        : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                                    }`}
                                  >
                                    {r}
                                  </button>
                                ))}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Luban Configuration Tables Inspector */}
                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
                  <h3 className="text-sm font-bold text-sky-400">
                    📊 Luban 配置表中心 (TablesManager.ts & schemaLuBan.ts 244张 GD* 表索引)
                  </h3>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {stateData.lubanConfigs.map((cfg) => (
                      <div
                        key={cfg.tableName}
                        className="rounded-xl border border-slate-800 bg-slate-950 p-3.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-bold text-amber-300">
                            {cfg.tableName}
                          </span>
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-sky-300">
                            {cfg.recordCount} 条记录
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-400">
                          模块: {cfg.moduleGroup} · Hash: {cfg.versionHash}
                        </div>
                        <p className="mt-1.5 text-xs text-slate-300">{cfg.description}</p>
                        <pre className="mt-2 overflow-x-auto rounded bg-slate-900 p-2 text-[10px] text-emerald-300">
                          {cfg.sampleJson}
                        </pre>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Unpack Tool Registry (解包工具/_registry/tools.csv) */}
                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
                  <h3 className="text-sm font-bold text-emerald-400">
                    🧰 逆向解包工具登记库 (对应 源仓库 `解包工具/_registry/tools.csv` 与《00_规范与说明》)
                  </h3>
                  <p className="mt-1 text-xs text-slate-400">
                    严格遵循源仓库《01_命名规范.md》《02_记录字段规范.md》《03_合规与授权边界.md》：所有敏感值均使用占位符{" "}
                    <code className="text-amber-300">&lt;APP_ID&gt;</code>、
                    <code className="text-amber-300">$&#123;WS_GATEWAY&#125;</code>，版本号统一采用 SemVer。
                  </p>

                  {/* Add New Tool Form */}
                  <div className="mt-4 grid gap-2 rounded-xl border border-slate-800 bg-slate-950 p-3.5 sm:grid-cols-6">
                    <input
                      value={newToolId}
                      onChange={(e) => setNewToolId(e.target.value)}
                      placeholder="工具编号"
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      value={newToolName}
                      onChange={(e) => setNewToolName(e.target.value)}
                      placeholder="工具名称"
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs"
                    />
                    <select
                      value={newToolCategory}
                      onChange={(e) => setNewToolCategory(e.target.value)}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs"
                    >
                      <option value="01_解包工具">01_解包工具</option>
                      <option value="02_解密工具">02_解密工具</option>
                      <option value="03_API调试">03_API调试</option>
                      <option value="04_Key与凭证管理">04_Key与凭证管理</option>
                      <option value="05_通用辅助">05_通用辅助</option>
                    </select>
                    <input
                      value={newToolVersion}
                      onChange={(e) => setNewToolVersion(e.target.value)}
                      placeholder="SemVer (v1.0.0)"
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      value={newToolCmd}
                      onChange={(e) => setNewToolCmd(e.target.value)}
                      placeholder="命令模板 (含占位符)"
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      onClick={() =>
                        executeGm("register_unpack_tool", {
                          toolId: newToolId,
                          name: newToolName,
                          category: newToolCategory,
                          platform: newToolPlatform,
                          version: newToolVersion,
                          status: "已收录",
                          commandTemplate: newToolCmd,
                        })
                      }
                      className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                    >
                      ➕ 登记新工具
                    </button>
                  </div>

                  <div className="mt-4 space-y-2.5">
                    {stateData.unpackRegistryTools.map((tool) => (
                      <div
                        key={tool.toolId}
                        className="rounded-xl border border-slate-800 bg-slate-950 p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="rounded bg-amber-500/20 px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
                              {tool.toolId}
                            </span>
                            <span className="text-sm font-bold text-white">
                              {tool.name}
                            </span>
                            <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-xs text-sky-300">
                              {tool.version}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-xs">
                            <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-300">
                              {tool.category} · {tool.platform}
                            </span>
                            <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-bold text-emerald-300">
                              {tool.status}
                            </span>
                          </div>
                        </div>
                        <div className="mt-1.5 text-xs text-slate-400">
                          合规授权边界: <span className="text-slate-200">{tool.authBoundary}</span>
                        </div>
                        <div className="mt-1.5 rounded bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] text-emerald-300">
                          $ {tool.commandTemplate}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 9: UNIAPP ARCHITECTURE PROJECT & INTERACTIVE MINI-PROGRAM SIMULATOR */}
            {activeTab === "uniapp_arch" && (
              <div className="grid gap-6 lg:grid-cols-12">
                {/* Left Column: Interactive WeChat Mini-Program Phone Frame Simulator */}
                <div className="lg:col-span-5 flex flex-col items-center">
                  <div className="w-full max-w-[380px] rounded-[36px] border-4 border-slate-700 bg-slate-900 p-3 shadow-2xl">
                    {/* WeChat Mini-Program Capsule Bar */}
                    <div className="flex items-center justify-between rounded-t-2xl bg-slate-950 px-4 py-2.5 border-b border-slate-800">
                      <span className="text-xs font-bold text-white">
                        暮光海岛 (UniApp 小程序端)
                      </span>
                      <div className="flex items-center gap-2 rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-xs">
                        <span>•••</span>
                        <span className="text-slate-600">|</span>
                        <span>◎</span>
                      </div>
                    </div>

                    {/* Mini-Program Viewport */}
                    <div className="h-[480px] overflow-y-auto bg-[#0b1120] p-3 text-xs space-y-2.5">
                      <div className="rounded-xl bg-slate-800/90 p-2.5 border border-slate-700">
                        <div className="flex justify-between font-bold text-amber-300">
                          <span>
                            {p?.avatar} {p?.nickName} (Lv.{p?.userLevel})
                          </span>
                          <span>繁荣度 {p?.prosperity}</span>
                        </div>
                        <div className="mt-1.5 grid grid-cols-2 gap-1 text-[11px] text-slate-300">
                          <span>🪙 菇菇币: {p?.coin.toLocaleString()}</span>
                          <span>💎 钻石: {p?.diamond.toLocaleString()}</span>
                        </div>
                      </div>

                      {uniSimPage === "index" && (
                        <div className="space-y-2">
                          <div className="font-bold text-amber-400">
                            pages/index/index.vue · 主岛生产建筑
                          </div>
                          {stateData.buildings.slice(0, 4).map((b) => (
                            <div
                              key={b.buildingUid}
                              className="rounded-xl bg-slate-800/70 p-2.5 border border-slate-700"
                            >
                              <div className="flex justify-between font-bold text-white">
                                <span>{b.name}</span>
                                <span className="text-sky-400">Lv.{b.level}</span>
                              </div>
                              <div className="mt-1 text-[11px] text-slate-400">
                                待收取: {b.unclaimedOutput} | 产能: {b.outputPerHour}/h
                              </div>
                              <div className="mt-2 flex gap-1.5">
                                <button
                                  onClick={() =>
                                    executeProto("CollectProductionBuilding", {
                                      buildingUid: b.buildingUid,
                                    })
                                  }
                                  className="flex-1 rounded bg-emerald-500 py-1 font-bold text-slate-950"
                                >
                                  收取产出
                                </button>
                                <button
                                  onClick={() =>
                                    executeProto("ProductionBuildingLevelUp", {
                                      buildingUid: b.buildingUid,
                                    })
                                  }
                                  className="flex-1 rounded bg-sky-500 py-1 font-bold text-slate-950"
                                >
                                  升级建筑
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {uniSimPage === "cultivate" && (
                        <div className="space-y-2">
                          <div className="font-bold text-amber-400">
                            pages/cultivate/index.vue · 孵化屋与图鉴
                          </div>
                          <button
                            onClick={() => executeProto("MushroomGachaDraw")}
                            className="w-full rounded-xl bg-amber-500 py-2 font-bold text-slate-950"
                          >
                            ✨ 消耗10露珠孵化蘑菇精
                          </button>
                          {stateData.mushrooms.slice(0, 4).map((m) => (
                            <div
                              key={m.mrUid}
                              className="rounded-xl bg-slate-800/70 p-2.5 border border-slate-700"
                            >
                              <div className="flex justify-between font-bold">
                                <span>
                                  [{m.rare}] {m.name}
                                </span>
                                <span className="text-amber-300">评分 {m.score}</span>
                              </div>
                              <button
                                onClick={() =>
                                  executeProto("Cultivate", { mrUid: m.mrUid })
                                }
                                className="mt-1.5 w-full rounded bg-violet-500 py-1 font-bold text-white"
                              >
                                🧬 合作繁育升星
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      {uniSimPage === "beach" && (
                        <div className="space-y-2">
                          <div className="font-bold text-amber-400">
                            pages/beach/index.vue · 沙滩·贸易船·雷达
                          </div>
                          {stateData.tasks.slice(0, 4).map((t) => (
                            <div
                              key={t.taskUid}
                              className="rounded-xl bg-slate-800/70 p-2.5 border border-slate-700"
                            >
                              <div className="font-bold text-white">{t.title}</div>
                              <div className="mt-1 text-[11px] text-slate-400">
                                奖励: {t.rewardItemName} ×{t.rewardCount}
                              </div>
                              <div className="mt-1.5 flex gap-1.5">
                                <button
                                  onClick={() =>
                                    executeProto("BoxCheerAssist", {
                                      taskUid: t.taskUid,
                                    })
                                  }
                                  className="flex-1 rounded bg-sky-500 py-1 font-bold text-slate-950"
                                >
                                  助威加速
                                </button>
                                <button
                                  onClick={() =>
                                    executeProto("ClaimTaskReward", {
                                      taskUid: t.taskUid,
                                    })
                                  }
                                  className="flex-1 rounded bg-emerald-500 py-1 font-bold text-slate-950"
                                >
                                  领奖
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {uniSimPage === "contest" && (
                        <div className="space-y-2">
                          <div className="font-bold text-amber-400">
                            pages/contest/index.vue · 争夺战小队
                          </div>
                          {stateData.teams.map((tm) => (
                            <div
                              key={tm.teamCode}
                              className="rounded-xl bg-slate-800/70 p-2.5 border border-slate-700"
                            >
                              <div className="flex justify-between font-bold">
                                <span>
                                  #{tm.rankPosition} {tm.teamName}
                                </span>
                                <span className="text-amber-300">
                                  {tm.warehouseScore}分
                                </span>
                              </div>
                              <button
                                onClick={() =>
                                  executeProto("TerritoryWarAction", {
                                    teamCode: tm.teamCode,
                                    subAction: "plunder",
                                  })
                                }
                                className="mt-1.5 w-full rounded bg-rose-600 py-1 font-bold text-white"
                              >
                                ⚔️ 奇袭夺宝 (+4600)
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Mini-Program Bottom TabBar (pages.json tabBar) */}
                    <div className="grid grid-cols-4 rounded-b-2xl border-t border-slate-800 bg-slate-950 py-2 text-center text-[11px]">
                      {[
                        { key: "index", label: "🏝️ 主岛" },
                        { key: "cultivate", label: "🥚 孵化" },
                        { key: "beach", label: "⛵ 沙滩" },
                        { key: "contest", label: "⚔️ 争夺战" },
                      ].map((tb) => (
                        <button
                          key={tb.key}
                          onClick={() => setUniSimPage(tb.key)}
                          className={`py-1 font-bold ${
                            uniSimPage === tb.key
                              ? "text-amber-400"
                              : "text-slate-400"
                          }`}
                        >
                          {tb.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right Column: Complete UniApp Project File Tree & Source Viewer */}
                <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-slate-900 p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-bold text-amber-400">
                        📱 UniApp 跨端工程源码树 (uniapp-muguang-haidao/)
                      </h2>
                      <p className="text-xs text-slate-400">
                        完整交付 14 个 UniApp 配置文件、网络协议层、状态管理与 6 大业务页面 (.vue)
                      </p>
                    </div>
                    <span className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-xs font-bold text-emerald-300">
                      共 {uniFiles.length} 个工程文件
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {uniFiles.map((f) => (
                      <button
                        key={f.relativePath}
                        onClick={() => setSelectedUniFile(f.relativePath)}
                        className={`rounded-lg px-2.5 py-1 font-mono text-[11px] transition ${
                          selectedUniFile === f.relativePath
                            ? "bg-amber-500 text-slate-950 font-bold"
                            : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                        }`}
                      >
                        {f.relativePath}
                      </button>
                    ))}
                  </div>

                  {currentUniFileObj && (
                    <div className="mt-4">
                      <div className="flex items-center justify-between rounded-t-xl bg-slate-950 px-4 py-2 text-xs text-slate-400 border border-b-0 border-slate-800">
                        <span className="font-mono text-amber-300">
                          {currentUniFileObj.path}
                        </span>
                        <span>{currentUniFileObj.size} bytes</span>
                      </div>
                      <pre className="max-h-[460px] overflow-auto rounded-b-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs text-slate-200 leading-relaxed">
                        {currentUniFileObj.content}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
