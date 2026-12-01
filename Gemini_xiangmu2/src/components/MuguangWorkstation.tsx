"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  RBAC_ROLES,
  RoleType,
  GAME_ENVIRONMENTS,
  ITEM_CATALOG,
  GM_ITEM_PACKAGES,
  GM_SKIP_TASKS,
  MODULE_ENUM_LIST,
  DEFAULT_RISK_RULE_CONFIG,
  PROTOCOL_DICTIONARY,
} from "@/lib/muguang-domain";

interface Player {
  id: number;
  uid: string;
  openId: string;
  nickName: string;
  avatar: string;
  level: number;
  exp: number;
  coin: number;
  diamond: number;
  star: number;
  waterCoin: number;
  wood: number;
  prosperity: number;
  mrCapacity: number;
  mrMaxScore: number;
  beachLevel: number;
  gachaCount: number;
  battlePassStage: number;
  signInDays: number;
  signedToday: boolean;
  vipStatus: number;
  env: string;
  token: string;
  tokenExpireMs: number;
  guideCompleted: boolean;
  role: RoleType;
  riskScore: number;
  riskLevel: string;
}

interface PlayerItem {
  id: number;
  uid: string;
  itemId: number;
  itemName: string;
  itemType: string;
  count: number;
  description: string;
}

interface Mushroom {
  id: number;
  mushroomUid: string;
  uid: string;
  configId: number;
  name: string;
  rare: string;
  level: number;
  star: number;
  score: number;
  jobType: string;
  workState: string;
  buildingSlot: number;
  tiredState: number;
  skills: string[];
  fetterGroup: string;
}

interface Building {
  id: number;
  uid: string;
  buildingId: number;
  name: string;
  category: string;
  level: number;
  unlocked: boolean;
  incomePerMin: number;
  unclaimedCoin: number;
  prosperityAdd: number;
  workerMushroomUid: string;
  workerName: string;
  upgradeCostCoin: number;
  upgradeCostWood: number;
}

interface Mission {
  id: number;
  uid: string;
  missionType: string;
  title: string;
  quality: string;
  status: string;
  requirementDesc: string;
  rewardCoin: number;
  rewardDiamond: number;
  rewardItemId: number;
  rewardItemCount: number;
  assignedInfo: string;
  progress: number;
  targetProgress: number;
}

interface ContestTeam {
  id: number;
  periodId: string;
  groupId: number;
  stage: string;
  teamId: string;
  teamNumber: number;
  teamName: string;
  captainUid: string;
  captainName: string;
  rank: number;
  accumulatedScore: number;
  defensePower: number;
  attackPower: number;
  carryResourceCount: number;
  isOwnTeam: boolean;
  members: Array<{
    uid: string;
    name: string;
    score: number;
    contribution: number;
    workState: string;
  }>;
  tasks: Array<{
    taskId: number;
    title: string;
    progress: number;
    target: number;
    score: number;
    status: string;
  }>;
}

interface ChatGroup {
  id: number;
  ownerUid: string;
  ownerName: string;
  name: string;
  desc: string;
  tagIds: string;
  writeCode: string;
  readCode: string;
  recommendScore: number;
  status: string;
  createdAt: string;
}

interface PayOrder {
  id: number;
  billNo: string;
  uid: string;
  skuId: number;
  productName: string;
  rechargeType: string;
  amountCents: number;
  state: number;
  rewardSummary: string;
  createdAt: string;
}

interface RiskEvent {
  id: number;
  uid: string;
  sessionId: string;
  actionId: string;
  sceneId: string;
  result: string;
  elapsedMs: number;
  score: number;
  riskLevel: string;
  hits: string[];
  createdAt: string;
}

interface GmLog {
  id: number;
  operatorUid: string;
  operatorRole: string;
  targetUid: string;
  funcName: string;
  endpoint: string;
  payload: string;
  status: string;
  message: string;
  createdAt: string;
}

interface UnpackTool {
  id: number;
  toolName: string;
  platform: string;
  version: string;
  purpose: string;
  usageCmd: string;
  sourceUrl: string;
  notes: string;
  status: string;
  lastVerifiedDate: string;
  runtimeEnv: string;
  sha256: string;
  authBasis: string;
  entryPath: string;
}

interface FullState {
  player: Player;
  allPlayers: Player[];
  items: PlayerItem[];
  mushrooms: Mushroom[];
  buildings: Building[];
  missions: Mission[];
  contests: ContestTeam[];
  chatGroups: ChatGroup[];
  payOrders: PayOrder[];
  riskEvents: RiskEvent[];
  gmLogs: GmLog[];
  unpackTools: UnpackTool[];
}

const MENU_META: Array<{
  id: string;
  label: string;
  group: "client" | "admin";
  badge?: string;
}> = [
  { id: "island_overview", label: "🏝️ 海岛主城与建筑", group: "client" },
  { id: "cultivate_room", label: "🍄 菇菇孵化与培育室", group: "client" },
  { id: "port_orders", label: "⛵ 贸易船·订单·雷达", group: "client" },
  { id: "beach_contest", label: "🏖️ 沙滩夺宝与争夺战", group: "client" },
  { id: "social_shop", label: "💬 私域社群与特权商城", group: "client" },
  {
    id: "gm_console",
    label: "🛠️ GM 调试与运营台",
    group: "admin",
    badge: "DebugGmPanel",
  },
  {
    id: "contest_ops",
    label: "⚔️ 争夺战赛事调度",
    group: "admin",
    badge: "TerritoryWar",
  },
  {
    id: "chatgroup_pay_ops",
    label: "📦 社群审核与充值补单",
    group: "admin",
    badge: "Ops",
  },
  {
    id: "risk_control",
    label: "🛡️ 行为风控监测引擎",
    group: "admin",
    badge: "RiskEngine",
  },
  {
    id: "reverse_registry",
    label: "🔍 逆向档案与解包工具库",
    group: "admin",
    badge: "wxapkg 222/223",
  },
  {
    id: "rbac_audit",
    label: "🔐 角色权限与审计日志",
    group: "admin",
    badge: "RBAC",
  },
];

export default function MuguangWorkstation({
  initialTab = "island_overview",
}: {
  initialTab?: string;
}) {
  const [state, setState] = useState<FullState | null>(null);
  const [activeUid, setActiveUid] = useState<string>("u_muguang_10001");
  const [activeTab, setActiveTab] = useState<string>(initialTab);
  const [loading, setLoading] = useState<boolean>(true);
  const [busy, setBusy] = useState<boolean>(false);
  const [toast, setToast] = useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>(null);

  // 223 新增 TestSpecificLoginPanel 弹窗状态
  const [showSpecificLogin, setShowSpecificLogin] = useState<boolean>(false);
  const [specEnv, setSpecEnv] = useState<string>("onlineWx");
  const [specUid, setSpecUid] = useState<string>("u_muguang_10001");
  const [specOpenId, setSpecOpenId] = useState<string>(
    "wx_openid_40672c6f884bb771_test"
  );
  const [specToken, setSpecToken] = useState<string>(
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.muguang_v223"
  );
  const [specExpiryMins, setSpecExpiryMins] = useState<string>("30");

  // GM 面板状态 (对应 DebugGmPanel.ts)
  const [gmTargetItemId, setGmTargetItemId] = useState<string>("4006");
  const [gmTargetItemCount, setGmTargetItemCount] = useState<string>("50");
  const [gmTargetLevel, setGmTargetLevel] = useState<string>("30");
  const [gmTargetStage, setGmTargetStage] = useState<string>("12");
  const [gmBatchInput, setGmBatchInput] = useState<string>(
    "add_item:1:50000\nadd_item:4006:30\nset_level:25"
  );
  const [gmDangerCode, setGmDangerCode] = useState<string>("");
  const [exportedJson, setExportedJson] = useState<string>("");

  // 社群二维码发布表单
  const [newGroupName, setNewGroupName] = useState<string>("");
  const [newGroupDesc, setNewGroupDesc] = useState<string>("");
  const [newGroupTags, setNewGroupTags] = useState<string>(
    "助培互助,争夺战组队"
  );

  // 逆向解包工具登记表单 (对应 解包工具/_registry/tools.csv)
  const [toolName, setToolName] = useState<string>("");
  const [toolPlatform, setToolPlatform] = useState<string>("wxmini");
  const [toolVersion, setToolVersion] = useState<string>("v1.0.0");
  const [toolPurpose, setToolPurpose] = useState<string>("");
  const [toolUsage, setToolUsage] = useState<string>("");
  const [protoSearch, setProtoSearch] = useState<string>("");

  const showNotice = (
    text: string,
    type: "success" | "error" | "info" = "success"
  ) => {
    setToast({ text, type });
  };

  const fetchState = useCallback(async (uidToLoad: string) => {
    try {
      const res = await fetch(
        `/api/state?uid=${encodeURIComponent(uidToLoad)}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (json.err_code === 0 && json.data) {
        setState(json.data);
      }
    } catch (e) {
      console.error("Failed to load state:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchState(activeUid);
  }, [activeUid, fetchState]);

  const currentRole: RoleType = state?.player?.role || "super_admin";
  const roleConfig = RBAC_ROLES[currentRole] || RBAC_ROLES.super_admin;
  const visibleMenus = MENU_META.filter((m) =>
    roleConfig.menus.includes(m.id)
  );

  // 若当前角色无权查看当前 tab，自动回退到首个可见菜单
  useEffect(() => {
    if (
      state &&
      visibleMenus.length > 0 &&
      !visibleMenus.some((m) => m.id === activeTab)
    ) {
      setActiveTab(visibleMenus[0].id);
    }
  }, [state, visibleMenus, activeTab]);

  // 通用海岛协议调用
  const callIslandProto = async (
    proto: string,
    payload: Record<string, unknown> = {}
  ) => {
    if (!state) return;
    setBusy(true);
    try {
      const res = await fetch("/api/island/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uid: state.player.uid, proto, ...payload }),
      });
      const json = await res.json();
      if (json.err_code === 0) {
        showNotice(`[${json.ackProto || proto}] ${json.message}`, "success");
        await fetchState(state.player.uid);
      } else {
        showNotice(json.err_msg || "操作失败", "error");
      }
    } finally {
      setBusy(false);
    }
  };

  // 通用 GM 接口调用
  const callGmApi = async (
    func: string,
    payload: Record<string, unknown> = {}
  ) => {
    if (!state) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/v2/user_gm_item/${func}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uid: state.player.uid,
          operatorRole: state.player.role,
          ...payload,
        }),
      });
      const json = await res.json();
      if (json.err_code === 0) {
        showNotice(json.message, "success");
        await fetchState(state.player.uid);
      } else {
        showNotice(json.err_msg || "GM 指令执行失败", "error");
      }
    } finally {
      setBusy(false);
    }
  };

  // 通用后台运营接口调用
  const callAdminOps = async (
    op: string,
    payload: Record<string, unknown> = {}
  ) => {
    if (!state) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/ops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uid: state.player.uid,
          operatorRole: state.player.role,
          op,
          ...payload,
        }),
      });
      const json = await res.json();
      if (json.err_code === 0) {
        showNotice(json.message, "success");
        await fetchState(state.player.uid);
      } else {
        showNotice(json.err_msg || "后台操作失败", "error");
      }
    } finally {
      setBusy(false);
    }
  };

  // 切换角色或环境
  const handleSwitchRoleOrEnv = async (nextRole?: RoleType, nextEnv?: string) => {
    if (!state) return;
    setBusy(true);
    try {
      const res = await fetch("/api/user/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "switch_role",
          uid: state.player.uid,
          role: nextRole || state.player.role,
          env: nextEnv || state.player.env,
        }),
      });
      const json = await res.json();
      if (json.err_code === 0) {
        showNotice(
          `已切换为角色 [${RBAC_ROLES[nextRole || state.player.role].label}] / 环境 [${nextEnv || state.player.env}]`,
          "info"
        );
        await fetchState(state.player.uid);
      }
    } finally {
      setBusy(false);
    }
  };

  // 223 TestSpecificLoginPanel.saveAndRestart
  const handleSpecificLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/user/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "specific_login",
          env: specEnv,
          uid: specUid.trim(),
          openId: specOpenId.trim(),
          token: specToken.trim(),
          expiryMinutes: Number(specExpiryMins),
        }),
      });
      const json = await res.json();
      if (json.err_code === 0) {
        setShowSpecificLogin(false);
        setActiveUid(specUid.trim());
        showNotice(
          `[TestSpecificLoginPanel] 使用指定测试账号登录成功 (${specUid.trim()} @ ${specEnv})`,
          "success"
        );
        await fetchState(specUid.trim());
      } else {
        showNotice(json.err_msg || "指定登录失败", "error");
      }
    } finally {
      setBusy(false);
    }
  };

  // 导出玩家 JSON 数据 (对应 DebugGmPanelExtensions.exportPlayerData)
  const handleExportPlayerData = () => {
    if (!state) return;
    const p = state.player;
    const dump = JSON.stringify(
      {
        uid: p.uid,
        nickName: p.nickName,
        env: p.env,
        level: p.level,
        exp: p.exp,
        coin: p.coin,
        diamond: p.diamond,
        star: p.star,
        prosperity: p.prosperity,
        mrMaxScore: p.mrMaxScore,
        itemCount: state.items.length,
        mushroomCount: state.mushrooms.length,
        exportTime: new Date().toISOString(),
        version: "1.0.0 (wxapkg_223)",
      },
      null,
      2
    );
    setExportedJson(dump);
    showNotice("GM: 玩家状态数据已导出为 JSON（对应 exportPlayerData）", "info");
  };

  // 发布群二维码
  const handlePublishChatGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!state) return;
    setBusy(true);
    try {
      const res = await fetch("/api/client/group-qrcode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "publish",
          ownerUid: state.player.uid,
          ownerName: state.player.nickName,
          name: newGroupName,
          desc: newGroupDesc,
          tagIds: newGroupTags,
          recommendScore: state.player.mrMaxScore,
        }),
      });
      const json = await res.json();
      if (json.err_code === 0) {
        setNewGroupName("");
        setNewGroupDesc("");
        showNotice(json.message, "success");
        await fetchState(state.player.uid);
      } else {
        showNotice(json.err_msg || "发布失败", "error");
      }
    } finally {
      setBusy(false);
    }
  };

  // 撤回群二维码
  const handleRevokeChatGroup = async (id: number) => {
    if (!state) return;
    setBusy(true);
    try {
      const res = await fetch("/api/client/group-qrcode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "revoke",
          id,
          operatorUid: state.player.uid,
          operatorRole: state.player.role,
        }),
      });
      const json = await res.json();
      if (json.err_code === 0) {
        showNotice(json.message, "info");
        await fetchState(state.player.uid);
      }
    } finally {
      setBusy(false);
    }
  };

  // 新增逆向工具登记
  const handleAddUnpackTool = async (e: React.FormEvent) => {
    e.preventDefault();
    await callAdminOps("registry_add_tool", {
      toolName,
      platform: toolPlatform,
      version: toolVersion,
      purpose: toolPurpose,
      usageCmd: toolUsage,
      sourceUrl: "https://github.com/Mack-top/MuGuangHaiDao_new",
      notes: "仅用于自有/受托小程序；凭证存放于 secure_store，不落盘",
      runtimeEnv: "Node.js 22 / Windows 11",
      authBasis: "自有",
    });
    setToolName("");
    setToolPurpose("");
    setToolUsage("");
  };

  if (loading || !state) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-100">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 px-8 py-6 text-center shadow-2xl">
          <div className="text-3xl">🏝️</div>
          <p className="mt-3 text-base font-medium text-amber-300">
            正在加载【暮光海岛 (wx40672c6f884bb771)】全栈业务引擎与 PostgreSQL 数据...
          </p>
        </div>
      </div>
    );
  }

  const { player } = state;
  const dewCount =
    state.items.find((i) => i.itemId === 4006)?.count ?? 0;
  const conchCount =
    state.items.find((i) => i.itemId === 4001)?.count ?? 0;
  const ownContestTeam =
    state.contests.find((c) => c.isOwnTeam) || state.contests[0];

  const filteredProtocols = PROTOCOL_DICTIONARY.filter(
    (p) =>
      !protoSearch.trim() ||
      p.name.toLowerCase().includes(protoSearch.toLowerCase()) ||
      p.c2s.toLowerCase().includes(protoSearch.toLowerCase()) ||
      p.s2c.toLowerCase().includes(protoSearch.toLowerCase()) ||
      p.desc.toLowerCase().includes(protoSearch.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* 顶部全局导航、多端路由与 RBAC 控制台 */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-900/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 text-xl shadow-lg">
              🏝️
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-white">
                  暮光海岛 · 全栈业务端与GM逆向工程平台
                </h1>
                <span className="rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-300">
                  wx40672c6f884bb771 (v222/v223)
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Cocos 3.8.4 逆向还原 · Next.js App Router + PostgreSQL + UniApp 跨端同源架构
              </p>
            </div>
          </div>

          {/* 顶栏页面路由快捷入口 */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Link
              href="/"
              className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 font-medium text-slate-200 hover:border-amber-400 hover:text-amber-300"
            >
              🏠 综合门户 (/)
            </Link>
            <Link
              href="/island"
              className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 font-medium text-slate-200 hover:border-amber-400 hover:text-amber-300"
            >
              🏝️ 海岛客户端 (/island)
            </Link>
            <Link
              href="/admin"
              className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 font-medium text-slate-200 hover:border-amber-400 hover:text-amber-300"
            >
              🛠️ GM与管理后台 (/admin)
            </Link>
            <Link
              href="/uniapp-preview"
              className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 font-medium text-emerald-300 hover:bg-emerald-500/25"
            >
              📱 UniApp 跨端架构预览 (/uniapp-preview)
            </Link>
          </div>
        </div>

        {/* 第二行：账号切换、环境切换、RBAC角色切换、223指定账号登录器入口与实时货币栏 */}
        <div className="border-t border-slate-800/70 bg-slate-950/70 px-4 py-2">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-slate-400">当前岛主:</span>
              <select
                value={player.uid}
                onChange={(e) => setActiveUid(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-white"
              >
                {state.allPlayers.map((p) => (
                  <option key={p.uid} value={p.uid}>
                    {p.avatar} {p.nickName} ({p.uid} · Lv.{p.level})
                  </option>
                ))}
              </select>

              <span className="text-slate-400">运行环境(EnvConf):</span>
              <select
                value={player.env}
                onChange={(e) =>
                  handleSwitchRoleOrEnv(undefined, e.target.value)
                }
                className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-cyan-300"
              >
                {GAME_ENVIRONMENTS.map((env) => (
                  <option key={env.env} value={env.env}>
                    {env.label}
                  </option>
                ))}
              </select>

              <span className="text-slate-400">RBAC角色:</span>
              <select
                value={player.role}
                onChange={(e) =>
                  handleSwitchRoleOrEnv(e.target.value as RoleType, undefined)
                }
                className="rounded-lg border border-amber-500/40 bg-slate-900 px-2 py-1 text-xs font-semibold text-amber-300"
              >
                {Object.values(RBAC_ROLES).map((r) => (
                  <option key={r.role} value={r.role}>
                    {r.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setShowSpecificLogin(true)}
                className="rounded-lg border border-purple-500/50 bg-purple-500/20 px-2.5 py-1 font-medium text-purple-200 hover:bg-purple-500/30"
              >
                🧪 223指定账号登录 (TestSpecificLoginPanel)
              </button>
            </div>

            {/* 玩家实时核心资源条 (对应 PlayerData.ts) */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-slate-800 px-2 py-1 text-amber-300">
                🪙 菇菇币: <strong>{Number(player.coin).toLocaleString()}</strong>
              </span>
              <span className="rounded-md bg-slate-800 px-2 py-1 text-cyan-300">
                💎 钻石: <strong>{player.diamond.toLocaleString()}</strong>
              </span>
              <span className="rounded-md bg-slate-800 px-2 py-1 text-emerald-300">
                🌿 繁荣度: <strong>{player.prosperity}</strong>
              </span>
              <span className="rounded-md bg-slate-800 px-2 py-1 text-yellow-300">
                ⭐ 星星: <strong>{player.star}</strong>
              </span>
              <span className="rounded-md bg-slate-800 px-2 py-1 text-orange-300">
                🪵 木材: <strong>{player.wood}</strong>
              </span>
              <span className="rounded-md bg-slate-800 px-2 py-1 text-sky-300">
                💧 孵化露珠(4006): <strong>{Number(dewCount)}</strong>
              </span>
              <span
                className={`rounded-md px-2 py-1 font-semibold ${
                  player.riskLevel === "high"
                    ? "bg-red-500/20 text-red-300"
                    : player.riskLevel === "medium"
                      ? "bg-amber-500/20 text-amber-300"
                      : "bg-emerald-500/20 text-emerald-300"
                }`}
              >
                🛡️ 风控: {player.riskLevel.toUpperCase()} ({player.riskScore}分)
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* 全局操作反馈提示条 */}
      {toast && (
        <div className="mx-auto max-w-7xl px-4 pt-3">
          <div
            className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-sm shadow-lg ${
              toast.type === "error"
                ? "border-red-500/50 bg-red-950/70 text-red-200"
                : toast.type === "info"
                  ? "border-cyan-500/50 bg-cyan-950/70 text-cyan-200"
                  : "border-emerald-500/50 bg-emerald-950/70 text-emerald-200"
            }`}
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="ml-4 text-xs opacity-75 hover:opacity-100"
            >
              ✕ 关闭
            </button>
          </div>
        </div>
      )}

      {/* 主体布局：左侧 RBAC 动态菜单 + 右侧工作区 */}
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 lg:grid-cols-12">
        {/* 左侧角色菜单栏 */}
        <aside className="space-y-4 lg:col-span-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                海岛客户端 (H5 / UniApp)
              </span>
              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] text-amber-300">
                UIPanels
              </span>
            </div>
            <div className="mt-2.5 space-y-1">
              {visibleMenus
                .filter((m) => m.group === "client")
                .map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setActiveTab(m.id)}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${
                      activeTab === m.id
                        ? "bg-gradient-to-r from-amber-500/25 to-orange-500/15 text-amber-300 ring-1 ring-amber-500/50"
                        : "text-slate-300 hover:bg-slate-800/80"
                    }`}
                  >
                    <span>{m.label}</span>
                  </button>
                ))}
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-slate-800 pt-4">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                GM 运营与逆向后台
              </span>
              <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[11px] text-cyan-300">
                {player.role}
              </span>
            </div>
            <div className="mt-2.5 space-y-1">
              {visibleMenus.filter((m) => m.group === "admin").length === 0 ? (
                <p className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-xs text-slate-400">
                  当前角色为【海岛玩家 (player)】，后台管理菜单已按 RBAC 策略隐藏。可在顶部下拉框切换为「超级管理员」或「GM运营」体验后台模块。
                </p>
              ) : (
                visibleMenus
                  .filter((m) => m.group === "admin")
                  .map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setActiveTab(m.id)}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${
                        activeTab === m.id
                          ? "bg-gradient-to-r from-cyan-500/25 to-blue-500/15 text-cyan-300 ring-1 ring-cyan-500/50"
                          : "text-slate-300 hover:bg-slate-800/80"
                      }`}
                    >
                      <span>{m.label}</span>
                      {m.badge && (
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                          {m.badge}
                        </span>
                      )}
                    </button>
                  ))
              )}
            </div>
          </div>

          {/* 当前角色权限摘要卡片 */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-200">当前角色权限边界</span>
              <span
                className={`rounded-md border px-2 py-0.5 text-[11px] ${roleConfig.badgeColor}`}
              >
                {player.role}
              </span>
            </div>
            <p className="mt-2 leading-relaxed text-slate-400">
              {roleConfig.description}
            </p>
            <div className="mt-3 flex flex-wrap gap-1">
              {roleConfig.permissions.map((perm) => (
                <span
                  key={perm}
                  className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300"
                >
                  {perm}
                </span>
              ))}
            </div>
          </div>
        </aside>

        {/* 右侧主业务内容面板 */}
        <section className="space-y-6 lg:col-span-9">
          {/* ==================== TAB 1: 海岛主城与生产建筑 ==================== */}
          {activeTab === "island_overview" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-gradient-to-r from-slate-900 via-slate-900 to-amber-950/30 p-5">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                    MODULE_CITY (3) & MODULE_Land (24) · BuildsManager.ts
                  </span>
                  <h2 className="mt-1 text-xl font-bold text-white">
                    暮光海岛主城 · 生态农田与生产建筑经营
                  </h2>
                  <p className="mt-1 text-xs text-slate-300">
                    岛主等级 Lv.{player.level}（经验 {player.exp}） · 海岛繁荣度{" "}
                    {player.prosperity} · 最高菇菇评分 {player.mrMaxScore} ·
                    累计签到 {player.signInDays} 天
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      callIslandProto("CollectProductionBuilding", {})
                    }
                    className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 shadow hover:bg-amber-400 disabled:opacity-50"
                  >
                    🪙 一键收取全岛建筑金币
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => callIslandProto("SignIn", {})}
                    className="rounded-xl border border-cyan-500/50 bg-cyan-500/20 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-50"
                  >
                    📅 每日签到领露珠 (SignIn)
                  </button>
                </div>
              </div>

              {/* 建筑卡片网格 */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {state.buildings.map((bld) => (
                  <div
                    key={bld.id}
                    className={`rounded-2xl border p-4 transition ${
                      bld.unlocked
                        ? "border-slate-800 bg-slate-900/90"
                        : "border-dashed border-amber-500/40 bg-slate-900/40"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-400">
                          ID:{bld.buildingId} · {bld.category.toUpperCase()}
                        </span>
                        <h3 className="mt-1 text-base font-bold text-white">
                          {bld.name}
                        </h3>
                      </div>
                      <span
                        className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                          bld.unlocked
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-amber-500/20 text-amber-300"
                        }`}
                      >
                        {bld.unlocked ? `Lv.${bld.level}` : "迷雾未扩建"}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-950/70 p-2.5 text-xs">
                      <div>
                        <span className="text-slate-400">产出速率</span>
                        <p className="font-semibold text-amber-300">
                          +{bld.incomePerMin}/分
                        </p>
                      </div>
                      <div>
                        <span className="text-slate-400">待收金币</span>
                        <p className="font-semibold text-emerald-300">
                          {bld.unclaimedCoin.toLocaleString()}
                        </p>
                      </div>
                      <div>
                        <span className="text-slate-400">繁荣度加成</span>
                        <p className="font-semibold text-cyan-300">
                          +{bld.prosperityAdd}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between text-xs text-slate-300">
                      <span>
                        🍄 驻守打工菇:{" "}
                        <strong className="text-amber-200">
                          {bld.workerName || "未委派"}
                        </strong>
                      </span>
                      {bld.unlocked && state.mushrooms.length > 0 && (
                        <select
                          value={bld.workerMushroomUid}
                          onChange={(e) => {
                            if (e.target.value) {
                              callIslandProto(
                                "MushroomUpDownProductionBuilding",
                                {
                                  buildingId: bld.buildingId,
                                  mushroomUid: e.target.value,
                                }
                              );
                            }
                          }}
                          className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-200"
                        >
                          <option value="">切换驻守菇菇...</option>
                          {state.mushrooms.map((m) => (
                            <option key={m.mushroomUid} value={m.mushroomUid}>
                              {m.name} ({m.rare}·评分{m.score})
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      {bld.unlocked && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            callIslandProto("CollectProductionBuilding", {
                              buildingId: bld.buildingId,
                            })
                          }
                          className="flex-1 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
                        >
                          收获金币 (+{Math.max(bld.unclaimedCoin, bld.incomePerMin * 3)})
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          callIslandProto(
                            bld.unlocked
                              ? "ProductionBuildingLevelUp"
                              : "ExpandMapTile",
                            { buildingId: bld.buildingId }
                          )
                        }
                        className="flex-1 rounded-xl border border-amber-500/40 bg-amber-500/20 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/30"
                      >
                        {bld.unlocked
                          ? `⬆️ 升级建筑 (${bld.upgradeCostCoin}币/${bld.upgradeCostWood}木)`
                          : `🗺️ 扩建解锁地块 (${bld.upgradeCostCoin}币)`}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ==================== TAB 2: 菇菇孵化、双亲培育与图鉴馆 ==================== */}
          {activeTab === "cultivate_room" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-gradient-to-r from-slate-900 to-purple-950/40 p-5">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-purple-300">
                    MushroomManager.ts · CultivateManager.ts · MrBookMain.ts
                  </span>
                  <h2 className="mt-1 text-xl font-bold text-white">
                    菇菇孵化舱、双亲基因培育室 (UIPeiYu) 与名将图鉴
                  </h2>
                  <p className="mt-1 text-xs text-slate-300">
                    当前持有孵化露珠 (4006): <strong>{Number(dewCount)}</strong>{" "}
                    滴 · 已累计孵化 <strong>{player.gachaCount}</strong> 次 ·
                    蘑菇容量: {state.mushrooms.length}/{player.mrCapacity}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      callIslandProto("MushroomGachaDraw", { count: 1 })
                    }
                    className="rounded-xl bg-purple-500 px-4 py-2 text-xs font-bold text-white shadow hover:bg-purple-400 disabled:opacity-50"
                  >
                    🥚 单次高级孵化 (-10露珠)
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      callIslandProto("MushroomGachaDraw", { count: 5 })
                    }
                    className="rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2 text-xs font-bold text-slate-950 shadow hover:opacity-95 disabled:opacity-50"
                  >
                    ✨ 五连十倍保底孵化 (-50露珠)
                  </button>
                </div>
              </div>

              {/* 蘑菇伙伴图鉴与培育卡片 */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {state.mushrooms.map((mr) => (
                  <div
                    key={mr.mushroomUid}
                    className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded px-2 py-0.5 text-xs font-bold ${
                              mr.rare === "UR"
                                ? "bg-amber-500/25 text-amber-300 ring-1 ring-amber-400/50"
                                : mr.rare === "SSR"
                                  ? "bg-purple-500/25 text-purple-300"
                                  : "bg-cyan-500/20 text-cyan-300"
                            }`}
                          >
                            {mr.rare}
                          </span>
                          <h3 className="text-base font-bold text-white">
                            {mr.name}
                          </h3>
                          <span className="text-xs text-yellow-400">
                            {"★".repeat(mr.star)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-400">
                          CfgID: {mr.configId} · 羁绊:【{mr.fetterGroup}】· 工种:{" "}
                          {mr.jobType} · 状态: {mr.workState}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="text-xs text-slate-400">综合评分</span>
                        <p className="text-lg font-extrabold text-amber-300">
                          {mr.score}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 space-y-1 rounded-xl bg-slate-950/70 p-2.5 text-xs">
                      {mr.skills.map((sk, idx) => (
                        <div key={idx} className="text-slate-300">
                          🔹 {sk}
                        </div>
                      ))}
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-400">
                        等级 Lv.{mr.level} · 精力状态:{" "}
                        {mr.tiredState === 1 ? "🔥 亢奋(EXCITED)" : "🙂 正常"}
                      </span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          callIslandProto("Cultivate", {
                            mushroomUid: mr.mushroomUid,
                          })
                        }
                        className="rounded-xl border border-purple-500/40 bg-purple-500/20 px-3 py-1.5 text-xs font-semibold text-purple-200 hover:bg-purple-500/30"
                      >
                        🧬 双亲基因培育升星 (Cultivate)
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* 背包道具仓库 (WarehousePanel) */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
                <h3 className="text-base font-bold text-white">
                  🎒 海岛仓库背包 (UIWarehousepanel · GDItem)
                </h3>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {state.items.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-200">
                          {item.itemName}
                        </span>
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-bold text-amber-300">
                          x{Number(item.count).toLocaleString()}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400">
                        ID:{item.itemId} · {item.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 3: 贸易船·居民订单·雷达与远征 ==================== */}
          {activeTab === "port_orders" && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-800 bg-gradient-to-r from-slate-900 to-cyan-950/40 p-5">
                <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  ShipManager.ts · MrOrderModule.ts · RadarModule.ts · ExpeditionService.ts
                </span>
                <h2 className="mt-1 text-xl font-bold text-white">
                  贸易船港口 (UIPortPanel) · 居民订单 · 雷达探测 · 组队远征
                </h2>
                <p className="mt-1 text-xs text-slate-300">
                  完成贸易船装箱与雷达派遣任务可获得大量菇菇币、暮光钻石、孵化露珠 (4006) 与培育结晶。
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {state.missions.map((ms) => (
                  <div
                    key={ms.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/90 p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="rounded bg-cyan-500/20 px-2 py-0.5 text-xs font-semibold text-cyan-300">
                          {ms.missionType.toUpperCase()} · {ms.quality}
                        </span>
                        <span className="text-xs text-emerald-300">
                          进度: {ms.progress}/{ms.targetProgress}
                        </span>
                      </div>
                      <h3 className="mt-2 text-base font-bold text-white">
                        {ms.title}
                      </h3>
                      <p className="mt-1 text-xs text-slate-300">
                        {ms.requirementDesc}
                      </p>
                      <p className="mt-2 text-xs text-slate-400">
                        委派信息:{" "}
                        <strong className="text-amber-200">
                          {ms.assignedInfo}
                        </strong>
                      </p>
                    </div>

                    <div className="mt-4 border-t border-slate-800 pt-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-amber-300">
                          奖励: +{ms.rewardCoin.toLocaleString()}币 / +
                          {ms.rewardDiamond}钻 / 道具#{ms.rewardItemId}×
                          {ms.rewardItemCount}
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            callIslandProto("MissionOperate", {
                              missionId: ms.id,
                            })
                          }
                          className="rounded-xl bg-cyan-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                        >
                          ⚓ 提交并领取奖励
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ==================== TAB 4: 暮光沙滩夺宝与小队争夺战 ==================== */}
          {activeTab === "beach_contest" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-gradient-to-r from-slate-900 to-orange-950/40 p-5">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-orange-300">
                    MODULE_Box (27) & MODULE_Contest (36/37) · BoxModule.ts / ContestModule.ts
                  </span>
                  <h2 className="mt-1 text-xl font-bold text-white">
                    暮光沙滩夺宝 (BoxLand) & 小队领地争夺战 (TerritoryWar)
                  </h2>
                  <p className="mt-1 text-xs text-slate-300">
                    当前沙滩人口等级: <strong>Lv.{player.beachLevel}</strong> ·
                    持有七彩海螺 (4001): <strong>{Number(conchCount)}</strong> ·
                    争夺战期次: <strong>{ownContestTeam?.periodId}</strong>{" "}
                    （当前阶段:{" "}
                    <span className="font-bold text-amber-300">
                      {ownContestTeam?.stage}
                    </span>
                    ）
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      callIslandProto("BeachOperate", { subAction: "upgrade" })
                    }
                    className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
                  >
                    🐚 升级沙滩等级 (-50七彩海螺)
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      callIslandProto("BeachOperate", {
                        subAction: "use_card",
                        cardItemId: 303,
                      })
                    }
                    className="rounded-xl border border-orange-500/50 bg-orange-500/20 px-4 py-2 text-xs font-semibold text-orange-200 hover:bg-orange-500/30"
                  >
                    🃏 打出【抢夺卡 303】夺取宝箱
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      callIslandProto("BeachOperate", {
                        subAction: "use_card",
                        cardItemId: 302,
                      })
                    }
                    className="rounded-xl border border-red-500/50 bg-red-500/20 px-4 py-2 text-xs font-semibold text-red-200 hover:bg-red-500/30"
                  >
                    ⚔️ 打出【驱逐卡 302】驱逐敌方
                  </button>
                </div>
              </div>

              {/* 争夺战分场排行榜与我方小队搬运状态 */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 lg:col-span-7">
                  <h3 className="text-base font-bold text-white">
                    🏆 小队争夺战同场积分榜 (UIContestTeamRankPanel)
                  </h3>
                  <div className="mt-3 space-y-2.5">
                    {state.contests.map((team) => (
                      <div
                        key={team.teamId}
                        className={`flex items-center justify-between rounded-xl border p-3 text-xs ${
                          team.isOwnTeam
                            ? "border-amber-500/50 bg-amber-500/10"
                            : "border-slate-800 bg-slate-950/70"
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="rounded bg-slate-800 px-2 py-0.5 font-bold text-amber-300">
                              #{team.rank}
                            </span>
                            <span className="text-sm font-bold text-white">
                              {team.teamName}
                            </span>
                            {team.isOwnTeam && (
                              <span className="rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                                我方小队
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-slate-400">
                            队长: {team.captainName} · 防守战力:{" "}
                            {team.defensePower} · 进攻战力: {team.attackPower} ·
                            已搬运物资: {team.carryResourceCount}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="text-slate-400">累计积分</span>
                          <p className="text-base font-extrabold text-amber-300">
                            {team.accumulatedScore.toLocaleString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 我方小队成员搬运监控 (UIContestCarryStatusPanel) */}
                <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 lg:col-span-5">
                  <h3 className="text-base font-bold text-white">
                    🚚 我方队员实时搬运状态 (CarryStatus)
                  </h3>
                  <div className="mt-3 space-y-2">
                    {ownContestTeam?.members.map((m) => (
                      <div
                        key={m.uid}
                        className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-white">{m.name}</p>
                          <p className="text-[11px] text-slate-400">
                            UID: {m.uid} · 战力评分: {m.score}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="rounded bg-cyan-500/20 px-2 py-0.5 text-[11px] text-cyan-300">
                            {m.workState}
                          </span>
                          <p className="mt-1 text-amber-300">
                            贡献值: {m.contribution}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 5: 私域社群二维码与特权商城 ==================== */}
          {activeTab === "social_shop" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* 玩家群二维码大厅 (ChatGroupPanel) */}
                <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 lg:col-span-7">
                  <div>
                    <span className="text-xs font-semibold text-emerald-400">
                      ChatGroupService.ts · /client/group-qrcode/*
                    </span>
                    <h3 className="text-lg font-bold text-white">
                      💬 暮光海岛互助社群二维码大厅 (ChatGroupPanel)
                    </h3>
                  </div>

                  <div className="space-y-3">
                    {state.chatGroups.map((cg) => (
                      <div
                        key={cg.id}
                        className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-base">🏝️</span>
                            <span className="text-sm font-bold text-white">
                              {cg.name}
                            </span>
                            <span
                              className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                                cg.status === "published"
                                  ? "bg-emerald-500/20 text-emerald-300"
                                  : "bg-red-500/20 text-red-300"
                              }`}
                            >
                              {cg.status === "published" ? "已上架" : "已撤回"}
                            </span>
                          </div>
                          <p className="mt-1 text-slate-300">{cg.desc}</p>
                          <p className="mt-1 text-[11px] text-slate-400">
                            发布者: {cg.ownerName} · 标签: [{cg.tagIds}] ·
                            推荐战力: {cg.recommendScore}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* 发布新群二维码表单 */}
                  <form
                    onSubmit={handlePublishChatGroup}
                    className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs"
                  >
                    <h4 className="font-bold text-amber-300">
                      ➕ 发布我的海岛互助群二维码 (publish-with-qrcode)
                    </h4>
                    <input
                      type="text"
                      required
                      placeholder="输入社群名称（如：暮光海岛SSR助培互助二群）"
                      value={newGroupName}
                      onChange={(e) => setNewGroupName(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                    />
                    <input
                      type="text"
                      placeholder="社群简介描述..."
                      value={newGroupDesc}
                      onChange={(e) => setNewGroupDesc(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="标签（英文逗号分隔）"
                        value={newGroupTags}
                        onChange={(e) => setNewGroupTags(e.target.value)}
                        className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                      />
                      <button
                        type="submit"
                        disabled={busy}
                        className="rounded-xl bg-emerald-500 px-4 py-2 font-bold text-slate-950 hover:bg-emerald-400"
                      >
                        授权并发布群码
                      </button>
                    </div>
                  </form>
                </div>

                {/* VIP月卡与三国名将菇礼包商城 (ShopMainPanel / UIShopVIPCardPanel) */}
                <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 lg:col-span-5">
                  <div>
                    <span className="text-xs font-semibold text-amber-400">
                      PayManager.ts · ShopVIPCardManager.ts · PeopleGiftMrEnum
                    </span>
                    <h3 className="text-lg font-bold text-white">
                      💎 暮光特权月卡与三国名将菇直购
                    </h3>
                  </div>

                  <div className="space-y-3 text-xs">
                    {[
                      {
                        skuId: 10040002,
                        title: "暮光尊享月卡 Plus (MonthPlus)",
                        price: "¥30.00",
                        amountCents: 3000,
                        type: "VIPCard",
                        desc: "PrivateCardSkuId=10040002：立得680钻+30露珠+免广告特权",
                      },
                      {
                        skuId: 1300201,
                        title: "三国名将·小乔菇礼盒 (MR_XIAO_QIAO)",
                        price: "¥68.00",
                        amountCents: 6800,
                        type: "GiftPack",
                        desc: "PeopleGiftMrEnum=1300201：UR小乔菇(130080)+680钻+8万币",
                      },
                      {
                        skuId: 1300301,
                        title: "三国名将·许褚菇礼盒 (MR_XU_CHU)",
                        price: "¥68.00",
                        amountCents: 6800,
                        type: "GiftPack",
                        desc: "PeopleGiftMrEnum=1300301：SSR许褚菇(140080)+680钻+8万币",
                      },
                      {
                        skuId: 1300401,
                        title: "三国名将·貂蝉菇礼盒 (MR_DIAO_CHAN)",
                        price: "¥68.00",
                        amountCents: 6800,
                        type: "GiftPack",
                        desc: "PeopleGiftMrEnum=1300401：UR貂蝉菇(150080)+680钻+8万币",
                      },
                    ].map((sku) => (
                      <div
                        key={sku.skuId}
                        className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-amber-300">
                            {sku.title}
                          </span>
                          <span className="rounded bg-amber-500/20 px-2 py-0.5 font-bold text-amber-200">
                            {sku.price}
                          </span>
                        </div>
                        <p className="mt-1 text-slate-400">{sku.desc}</p>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            callAdminOps("pay_create", {
                              skuId: sku.skuId,
                              productName: sku.title,
                              amountCents: sku.amountCents,
                              rechargeType: sku.type,
                            })
                          }
                          className="mt-2.5 w-full rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 py-1.5 font-bold text-slate-950 hover:opacity-95"
                        >
                          立即下单购买 (CreatePayOrder)
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 6: GM 调试与运营控制台 (DebugGmPanel) ==================== */}
          {activeTab === "gm_console" && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-cyan-500/30 bg-gradient-to-r from-slate-900 to-cyan-950/40 p-5">
                <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  DebugGmPanel.ts · DebugGmPanelExtensions.ts · BuyItemGmPanel.ts
                </span>
                <h2 className="mt-1 text-xl font-bold text-white">
                  🛠️ 暮光海岛 GM 调试与玩家运营中心 (/admin/v2/user_gm_item/*)
                </h2>
                <p className="mt-1 text-xs text-slate-300">
                  1:1 复刻原包内置 GM 调试面板与扩展指令集，所有操作实时写入 PostgreSQL 并记录审计日志。
                </p>
              </div>

              {/* 1. 原包预设快捷道具礼包 (ITEM_PACKAGES) */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
                <h3 className="text-base font-bold text-white">
                  🎁 一键发放原包预设礼包 (DebugGmPanelExtensions.ITEM_PACKAGES)
                </h3>
                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
                  {Object.values(GM_ITEM_PACKAGES).map((pkg) => (
                    <div
                      key={pkg.key}
                      className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 text-xs"
                    >
                      <div>
                        <span className="font-bold text-amber-300">
                          {pkg.name}
                        </span>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {pkg.desc}
                        </p>
                        <ul className="mt-2 space-y-0.5 text-slate-300">
                          {pkg.items.map((it, i) => (
                            <li key={i}>
                              • {it.description} (#{it.itemId}) ×
                              {it.itemCount.toLocaleString()}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          callGmApi("add_package", {
                            packageKey: pkg.key,
                            multiplier: 1,
                          })
                        }
                        className="mt-3 w-full rounded-lg bg-cyan-500 py-1.5 font-bold text-slate-950 hover:bg-cyan-400"
                      >
                        一键发放【{pkg.key}】
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* 2. 单项道具自选发放、角色等级与战令阶段设置 */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 text-xs">
                  <h3 className="text-sm font-bold text-white">
                    🎯 道具自选发放/扣除 (BuyItemGmPanel / add_item)
                  </h3>
                  <div>
                    <label className="text-slate-400">选择目标道具 (ItemId):</label>
                    <select
                      value={gmTargetItemId}
                      onChange={(e) => setGmTargetItemId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                    >
                      {Object.values(ITEM_CATALOG).map((it) => (
                        <option key={it.id} value={it.id}>
                          [{it.id}] {it.name} — {it.desc}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-slate-400">数量 (itemCount):</label>
                    <input
                      type="number"
                      value={gmTargetItemCount}
                      onChange={(e) => setGmTargetItemCount(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        callGmApi("add_item", {
                          itemId: Number(gmTargetItemId),
                          itemCount: Number(gmTargetItemCount),
                        })
                      }
                      className="flex-1 rounded-xl bg-emerald-500 py-2 font-bold text-slate-950 hover:bg-emerald-400"
                    >
                      ➕ 发放道具 (add_item)
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        callGmApi("consume_item", {
                          itemId: Number(gmTargetItemId),
                          itemCount: Number(gmTargetItemCount),
                        })
                      }
                      className="flex-1 rounded-xl border border-red-500/40 bg-red-500/20 py-2 font-bold text-red-200 hover:bg-red-500/30"
                    >
                      ➖ 扣除道具 (consume_item)
                    </button>
                  </div>
                </div>

                {/* 等级、战令阶段、引导跳过 */}
                <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 text-xs">
                  <h3 className="text-sm font-bold text-white">
                    ⚡ 等级调整、战令阶段与任务跳过 (set_level / claim_task)
                  </h3>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1}
                      max={999}
                      value={gmTargetLevel}
                      onChange={(e) => setGmTargetLevel(e.target.value)}
                      placeholder="目标等级 (1-999)"
                      className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        callGmApi("set_level", { level: Number(gmTargetLevel) })
                      }
                      className="rounded-xl bg-amber-500 px-4 py-2 font-bold text-slate-950 hover:bg-amber-400"
                    >
                      设置玩家等级
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={gmTargetStage}
                      onChange={(e) => setGmTargetStage(e.target.value)}
                      placeholder="BattlePass目标阶段"
                      className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        callGmApi("set_battle_pass_stage", {
                          activityId: 101,
                          targetStage: Number(gmTargetStage),
                        })
                      }
                      className="rounded-xl bg-purple-500 px-4 py-2 font-bold text-white hover:bg-purple-400"
                    >
                      设置战令阶段
                    </button>
                  </div>

                  <div className="pt-1">
                    <p className="mb-1.5 text-slate-400">
                      快捷跳过主线/新手引导任务 (DebugGmPanel.ke):
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {GM_SKIP_TASKS.map((tk) => (
                        <button
                          key={tk.key}
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            callGmApi("claim_task", { taskId: tk.taskId })
                          }
                          className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-left text-[11px] text-slate-200 hover:border-cyan-400 hover:text-cyan-300"
                        >
                          ⏭️ {tk.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. 批量 GM 指令执行器 + 高危操作安全确认码 + 玩家数据导出 */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 text-xs">
                  <h3 className="text-sm font-bold text-white">
                    📜 批量 GM 指令脚本执行 (executeBatchCommands)
                  </h3>
                  <p className="text-slate-400">
                    格式: 每行一条 `add_item:道具ID:数量` 或 `set_level:等级`
                  </p>
                  <textarea
                    rows={4}
                    value={gmBatchInput}
                    onChange={(e) => setGmBatchInput(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 font-mono text-xs text-emerald-300"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      callGmApi("batch_commands", {
                        commands: gmBatchInput
                          .split("\n")
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    className="w-full rounded-xl bg-cyan-500 py-2 font-bold text-slate-950 hover:bg-cyan-400"
                  >
                    ▶️ 执行批量 GM 指令
                  </button>
                </div>

                <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 text-xs">
                  <h3 className="text-sm font-bold text-white">
                    ⚠️ 高危防误触操作 & 存档 JSON 导出
                  </h3>
                  <p className="text-slate-400">
                    原包 `DebugGmPanelExtensions` 要求输入确认码 `CLEAR_ALL`（清空背包）或 `RESET_PLAYER_DATA`（重置玩家）：
                  </p>
                  <input
                    type="text"
                    value={gmDangerCode}
                    onChange={(e) => setGmDangerCode(e.target.value)}
                    placeholder="输入 CLEAR_ALL 或 RESET_PLAYER_DATA"
                    className="w-full rounded-lg border border-red-500/40 bg-slate-950 px-3 py-2 text-white"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        callGmApi("clear_inventory", {
                          confirmCode: gmDangerCode.trim(),
                        })
                      }
                      className="flex-1 rounded-xl border border-red-500/50 bg-red-500/20 py-2 font-bold text-red-200 hover:bg-red-500/30"
                    >
                      清空背包 (clear_inventory)
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        callGmApi("reset_player", {
                          confirmCode: gmDangerCode.trim(),
                        })
                      }
                      className="flex-1 rounded-xl border border-orange-500/50 bg-orange-500/20 py-2 font-bold text-orange-200 hover:bg-orange-500/30"
                    >
                      重置账号 (reset_player)
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportPlayerData}
                    className="w-full rounded-xl border border-slate-700 bg-slate-800 py-2 font-semibold text-slate-200 hover:bg-slate-700"
                  >
                    📤 导出当前玩家快照 JSON (exportPlayerData)
                  </button>
                  {exportedJson && (
                    <pre className="max-h-32 overflow-auto rounded-lg bg-slate-950 p-2 text-[11px] text-amber-300">
                      {exportedJson}
                    </pre>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 7: 争夺战赛事与活动后台调度 ==================== */}
          {activeTab === "contest_ops" && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
                <span className="text-xs font-semibold text-amber-400">
                  ContestModule.ts · TerritoryWarStage · ContestMockData.ts
                </span>
                <h2 className="mt-1 text-xl font-bold text-white">
                  ⚔️ 小队领地争夺战赛事阶段调度与结算台
                </h2>
                <p className="mt-1 text-xs text-slate-300">
                  支持一键切换全服争夺战期次阶段（复刻 `ContestStageSwitchMockData`），管理小队筹备任务与战利品结算分配。
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  {[
                    { code: "Preheat", label: "1. 预热期 (Preheat)" },
                    { code: "Registration", label: "2. 报名期 (Registration)" },
                    { code: "Task", label: "3. 筹备任务期 (Task)" },
                    { code: "Battle", label: "4. 沙盘夺宝对战期 (Battle)" },
                    { code: "Settlement", label: "5. 战利品结算期 (Settlement)" },
                  ].map((st) => (
                    <button
                      key={st.code}
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        callAdminOps("contest_stage_switch", { stage: st.code })
                      }
                      className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                        ownContestTeam?.stage === st.code
                          ? "bg-amber-500 text-slate-950 shadow"
                          : "border border-slate-700 bg-slate-950 text-slate-300 hover:border-amber-400"
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 小队筹备任务列表与队长结算 */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
                  <h3 className="text-base font-bold text-white">
                    📋 小队筹备任务管理 (ContestTaskMockData)
                  </h3>
                  <div className="mt-3 space-y-2.5 text-xs">
                    {ownContestTeam?.tasks.map((tk) => (
                      <div
                        key={tk.taskId}
                        className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/80 p-3"
                      >
                        <div>
                          <span className="font-bold text-white">
                            #{tk.taskId} {tk.title}
                          </span>
                          <p className="mt-0.5 text-slate-400">
                            进度: {tk.progress}/{tk.target} · 贡献积分: +
                            {tk.score}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={busy || tk.status === "completed"}
                          onClick={() =>
                            callAdminOps("contest_task_finish", {
                              taskId: tk.taskId,
                            })
                          }
                          className="rounded-lg bg-emerald-500 px-3 py-1.5 font-bold text-slate-950 disabled:bg-slate-800 disabled:text-slate-500"
                        >
                          {tk.status === "completed" ? "已完成" : "立即完成任务"}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
                  <div>
                    <h3 className="text-base font-bold text-white">
                      🎁 队长结算战利品分配 (SettlementMockData)
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-slate-300">
                      对应协议 `C2LS_SubmitTerritoryWarDistribution`：当期次进入结算阶段后，队长可根据队员贡献值提交最终奖励分配方案。
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => callAdminOps("contest_distribute", {})}
                    className="mt-4 w-full rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 py-2.5 text-xs font-bold text-slate-950 shadow"
                  >
                    🏆 执行本期战利品全员分配 (+300钻 / +35,000币)
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 8: 社群二维码审核与充值订单补发 ==================== */}
          {activeTab === "chatgroup_pay_ops" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {/* 社群二维码后台审核与撤回 */}
                <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
                  <h3 className="text-base font-bold text-white">
                    💬 玩家社群二维码审核台 (/client/group-qrcode/revoke)
                  </h3>
                  <div className="mt-3 space-y-2.5 text-xs">
                    {state.chatGroups.map((cg) => (
                      <div
                        key={cg.id}
                        className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/80 p-3"
                      >
                        <div>
                          <p className="font-bold text-white">
                            #{cg.id} {cg.name}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            writeCode: {cg.writeCode} · 状态: {cg.status}
                          </p>
                        </div>
                        {cg.status === "published" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleRevokeChatGroup(cg.id)}
                            className="rounded-lg border border-red-500/40 bg-red-500/20 px-3 py-1.5 font-semibold text-red-200 hover:bg-red-500/30"
                          >
                            撤回下架 (Revoke)
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* 充值订单监控与补单发货 */}
                <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
                  <h3 className="text-base font-bold text-white">
                    💳 充值订单流水与补单台 (PayOrderState: 100/200/300)
                  </h3>
                  <div className="mt-3 space-y-2.5 text-xs">
                    {state.payOrders.map((ord) => (
                      <div
                        key={ord.id}
                        className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/80 p-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-amber-300">
                              {ord.productName}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                ord.state === 300
                                  ? "bg-emerald-500/20 text-emerald-300"
                                  : "bg-amber-500/20 text-amber-300"
                              }`}
                            >
                              {ord.state === 300
                                ? "300 已发货(Delivered)"
                                : "200 已支付待发货(Paid)"}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-400">
                            单号: {ord.billNo} · 玩家: {ord.uid} · 金额: ¥
                            {(ord.amountCents / 100).toFixed(2)}
                          </p>
                        </div>
                        {ord.state !== 300 && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              callAdminOps("pay_deliver", {
                                billNo: ord.billNo,
                              })
                            }
                            className="rounded-lg bg-amber-500 px-3 py-1.5 font-bold text-slate-950 hover:bg-amber-400"
                          >
                            补单发货 (PayDeliver)
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 9: 行为风控监测与评分引擎 ==================== */}
          {activeTab === "risk_control" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
                <div>
                  <span className="text-xs font-semibold text-emerald-400">
                    RiskControlManager.ts · RiskScoreEngine.ts · RiskRuleConfig.ts
                  </span>
                  <h2 className="mt-1 text-xl font-bold text-white">
                    🛡️ 客户端行为风控监测与反脚本评分引擎 (version: local-v2)
                  </h2>
                  <p className="mt-1 text-xs text-slate-300">
                    监测 17 类关键行为 (`RiskActionId`) 的点击间隔方差、固定指针坐标与收菜批次规律。
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      callAdminOps("risk_simulate", { mode: "normal" })
                    }
                    className="rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950"
                  >
                    ✅ 模拟正常玩家行为
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      callAdminOps("risk_simulate", { mode: "fixed_pointer" })
                    }
                    className="rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950"
                  >
                    ⚠️ 模拟中危固定批次收菜
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      callAdminOps("risk_simulate", { mode: "macro_bot" })
                    }
                    className="rounded-xl bg-red-500 px-3.5 py-2 text-xs font-bold text-white"
                  >
                    🚨 模拟高危连点器宏脚本
                  </button>
                </div>
              </div>

              {/* 原包默认风控参数表 */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
                <h3 className="text-sm font-bold text-white">
                  ⚙️ 原包逆向 `DEFAULT_RISK_RULE_CONFIG` 阈值参数
                </h3>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                  {Object.entries(DEFAULT_RISK_RULE_CONFIG).map(([k, v]) => (
                    <div
                      key={k}
                      className="rounded-xl border border-slate-800 bg-slate-950/80 p-2.5"
                    >
                      <span className="text-[11px] text-slate-400">{k}</span>
                      <p className="mt-0.5 font-mono font-bold text-cyan-300">
                        {String(v)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* 实时风控事件流水 */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
                <h3 className="text-sm font-bold text-white">
                  📊 玩家行为风控打点与评分流水 (risk_events)
                </h3>
                <div className="mt-3 space-y-2 text-xs">
                  {state.riskEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 p-3"
                    >
                      <div>
                        <span className="font-mono font-bold text-white">
                          [{ev.actionId}]
                        </span>{" "}
                        <span className="text-slate-400">
                          玩家: {ev.uid} · 场景: {ev.sceneId} · 间隔:{" "}
                          {ev.elapsedMs}ms
                        </span>
                        <p className="mt-1 text-[11px] text-slate-300">
                          命中规则: {ev.hits.join(" , ")}
                        </p>
                      </div>
                      <span
                        className={`rounded-lg px-2.5 py-1 font-bold ${
                          ev.riskLevel === "high"
                            ? "bg-red-500/20 text-red-300"
                            : ev.riskLevel === "medium"
                              ? "bg-amber-500/20 text-amber-300"
                              : "bg-emerald-500/20 text-emerald-300"
                        }`}
                      >
                        {ev.riskLevel.toUpperCase()} ({ev.score}分)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 10: 逆向工程全景档案 & 解包工具登记库 ==================== */}
          {activeTab === "reverse_registry" && (
            <div className="space-y-6">
              {/* 1. 暮光海岛 wxapkg 逆向工程核心技术指标 */}
              <div className="rounded-2xl border border-amber-500/30 bg-slate-900/90 p-5">
                <span className="text-xs font-semibold text-amber-400">
                  Reverse Engineering Report · wx40672c6f884bb771 (版本 222 vs 223)
                </span>
                <h2 className="mt-1 text-xl font-bold text-white">
                  🔍 【暮光海岛】包体逆向分析与 `解包工具` 合规登记库
                </h2>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                    <span className="text-slate-400">加密容器特征</span>
                    <p className="mt-1 font-bold text-amber-300">
                      V1MMWX (PBKDF2+AES+XOR 0x37)
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-800 bg-slate-950 p-3">
                    <span className="text-slate-400">引擎与模块总数</span>
                    <p className="mt-1 font-bold text-cyan-300">
                      Cocos 3.8.4 · 1,085 个 TS 模块
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-800 bg-slate-950 p-3">
                    <span className="text-slate-400">222 → 223 增量差异</span>
                    <p className="mt-1 font-bold text-purple-300">
                      +TestSpecificLoginPanel.ts
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-800 bg-slate-950 p-3">
                    <span className="text-slate-400">配置表与协议规模</span>
                    <p className="mt-1 font-bold text-emerald-300">
                      244 张 GD* 表 · 257 C2S / 290 S2C
                    </p>
                  </div>
                </div>
              </div>

              {/* 2. 解包工具登记表 (_registry/tools.csv 13列规范) */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-white">
                      🧰 逆向解包工具登记表 (对应 `解包工具/_registry/tools.csv` 13 列规范)
                    </h3>
                    <p className="text-xs text-slate-400">
                      严格遵循 `01_命名规范.md`（`{"{平台代码}_{工具名}_v{版本}.md"}`）、`02_记录字段规范.md` 与 `03_合规与授权边界.md`（真实凭证仅放本地 `secure_store/`）。
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-3 text-xs">
                  {state.unpackTools.map((tl) => (
                    <div
                      key={tl.id}
                      className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-cyan-500/20 px-2 py-0.5 font-mono font-bold text-cyan-300">
                            {tl.platform}
                          </span>
                          <span className="text-sm font-bold text-white">
                            {tl.toolName}
                          </span>
                          <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-amber-300">
                            {tl.version}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <select
                            value={tl.status}
                            onChange={(e) =>
                              callAdminOps("registry_update_status", {
                                id: tl.id,
                                status: e.target.value,
                              })
                            }
                            className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-emerald-300"
                          >
                            <option value="规划中">规划中</option>
                            <option value="已收录">已收录</option>
                            <option value="待验证">待验证</option>
                            <option value="已归档">已归档</option>
                          </select>
                        </div>
                      </div>
                      <p className="mt-1.5 text-slate-300">
                        <strong>用途:</strong> {tl.purpose}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-amber-200">
                        使用方法: {tl.usageCmd}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        条目路径: <code>{tl.entryPath}</code> · 授权依据:{" "}
                        {tl.authBasis} · 验证日期: {tl.lastVerifiedDate} ·
                        注意事项: {tl.notes}
                      </p>
                    </div>
                  ))}
                </div>

                {/* 新增工具登记表单 */}
                <form
                  onSubmit={handleAddUnpackTool}
                  className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs md:grid-cols-3"
                >
                  <input
                    type="text"
                    required
                    placeholder="工具名称（如 luban-exporter（配置表导出））"
                    value={toolName}
                    onChange={(e) => setToolName(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  />
                  <div className="flex gap-2">
                    <select
                      value={toolPlatform}
                      onChange={(e) => setToolPlatform(e.target.value)}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                    >
                      <option value="wxmini">wxmini (微信小程序)</option>
                      <option value="game">game (游戏)</option>
                      <option value="app">app (APP)</option>
                      <option value="common">common (跨平台通用)</option>
                    </select>
                    <input
                      type="text"
                      required
                      placeholder="SemVer版本 (如 v1.2.0)"
                      value={toolVersion}
                      onChange={(e) => setToolVersion(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                    />
                  </div>
                  <input
                    type="text"
                    required
                    placeholder="用途说明（动词开头）"
                    value={toolPurpose}
                    onChange={(e) => setToolPurpose(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  />
                  <input
                    type="text"
                    required
                    placeholder="命令行用法（如 node unpack.js -i <INPUT_PKG> -o <OUTPUT_DIR>）"
                    value={toolUsage}
                    onChange={(e) => setToolUsage(e.target.value)}
                    className=" rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white md:col-span-2"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-xl bg-amber-500 py-2 font-bold text-slate-950 hover:bg-amber-400"
                  >
                    ➕ 登记新工具入库
                  </button>
                </form>
              </div>

              {/* 3. 通信协议字典检索 */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-white">
                    📡 逆向通信协议字典检索 (HTTP + WebSocket Protobuf C2LS/LS2C)
                  </h3>
                  <input
                    type="text"
                    placeholder="搜索协议名 / 模块 / C2LS..."
                    value={protoSearch}
                    onChange={(e) => setProtoSearch(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
                  />
                </div>
                <div className="mt-3 space-y-2 text-xs">
                  {filteredProtocols.map((p, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-800 bg-slate-950/80 p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-amber-300">
                          [{p.category}] {p.name}
                        </span>
                        <span className="font-mono text-[11px] text-cyan-300">
                          {p.module}
                        </span>
                      </div>
                      <p className="mt-1 font-mono text-[11px] text-slate-300">
                        <strong>C2S:</strong> {p.c2s} → <strong>S2C:</strong>{" "}
                        {p.s2c}
                      </p>
                      <p className="mt-1 text-slate-400">{p.desc}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* 4. 原包 ModuleEnum 业务模块映射表 */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
                <h3 className="text-base font-bold text-white">
                  🧩 原包 `ModuleEnum.ts` 与 `GameModules.ts` 业务模块架构表
                </h3>
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 text-xs">
                  {MODULE_ENUM_LIST.map((mod) => (
                    <div
                      key={mod.id}
                      className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5"
                    >
                      <span className="font-mono font-bold text-amber-300">
                        [{mod.id}] {mod.code}
                      </span>
                      <p className="mt-0.5 text-slate-200">{mod.name}</p>
                      <span className="text-[11px] text-slate-400">
                        归属场景: {mod.scene}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 11: RBAC 权限矩阵与 GM 审计流水 ==================== */}
          {activeTab === "rbac_audit" && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
                <h2 className="text-lg font-bold text-white">
                  🔐 RBAC 角色菜单权限矩阵与 GM 审计日志 (gm_audit_logs)
                </h2>
                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
                  {Object.values(RBAC_ROLES).map((r) => (
                    <div
                      key={r.role}
                      className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white">{r.label}</span>
                        <button
                          type="button"
                          onClick={() => handleSwitchRoleOrEnv(r.role)}
                          className="rounded bg-slate-800 px-2 py-1 text-[11px] text-amber-300 hover:bg-slate-700"
                        >
                          切换至此角色
                        </button>
                      </div>
                      <p className="mt-1 text-slate-400">{r.description}</p>
                      <p className="mt-2 text-[11px] text-cyan-300">
                        可见菜单 ({r.menus.length}): {r.menus.join(", ")}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
                <h3 className="text-base font-bold text-white">
                  📋 GM 与后台操作实时审计日志
                </h3>
                <div className="mt-3 space-y-2 text-xs">
                  {state.gmLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 p-3"
                    >
                      <div>
                        <span className="font-mono font-bold text-amber-300">
                          [{log.funcName}]
                        </span>{" "}
                        <span className="text-slate-200">{log.message}</span>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                          {log.endpoint} · 操作人: {log.operatorUid} (
                          {log.operatorRole}) → 目标: {log.targetUid}
                        </p>
                      </div>
                      <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-[11px] text-emerald-300">
                        {log.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* ==================== 223版本新增：TestSpecificLoginPanel 模态窗 ==================== */}
      {showSpecificLogin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-purple-500/50 bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <span className="rounded bg-purple-500/20 px-2 py-0.5 text-xs font-bold text-purple-300">
                  v223 新增模块 · chunks:///_virtual/TestSpecificLoginPanel.ts
                </span>
                <h3 className="mt-1 text-lg font-bold text-white">
                  指定账号凭证测试登录器 (TestSpecificLoginPanel)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSpecificLogin(false)}
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-400">
              复刻 223 包体新增的 `TestSpecificLoginPanel`：写入 `testSpecificEnv`、`testSpecificUid`、`testSpecificOpenId`、`testSpecificUserToken` 与 `testSpecificTokenExpireMs` 并热重载登录态。
            </p>
            <form
              onSubmit={handleSpecificLoginSubmit}
              className="mt-4 space-y-3 text-xs"
            >
              <div>
                <label className="text-slate-300">目标环境 (envInput):</label>
                <select
                  value={specEnv}
                  onChange={(e) => setSpecEnv(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                >
                  {GAME_ENVIRONMENTS.map((e) => (
                    <option key={e.env} value={e.env}>
                      {e.env} — {e.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-slate-300">指定玩家 UID (uidInput):</label>
                <input
                  type="text"
                  required
                  value={specUid}
                  onChange={(e) => setSpecUid(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="text-slate-300">指定 OpenID (openIdInput):</label>
                <input
                  type="text"
                  required
                  value={specOpenId}
                  onChange={(e) => setSpecOpenId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="text-slate-300">指定 Token (tokenInput):</label>
                <input
                  type="text"
                  required
                  value={specToken}
                  onChange={(e) => setSpecToken(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="text-slate-300">
                  过期分钟数 (expiryMinutesInput, 默认 30):
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={specExpiryMins}
                  onChange={(e) => setSpecExpiryMins(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="flex-1 rounded-xl bg-purple-500 py-2.5 font-bold text-white hover:bg-purple-400"
                >
                  保存凭证并重启登录 (saveAndRestart)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSpecEnv("onlineWx");
                    setSpecUid("u_muguang_10001");
                    setSpecOpenId("wx_openid_40672c6f884bb771_01");
                    setSpecExpiryMins("30");
                  }}
                  className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-slate-300 hover:bg-slate-700"
                >
                  重置默认 (resetInputs)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
