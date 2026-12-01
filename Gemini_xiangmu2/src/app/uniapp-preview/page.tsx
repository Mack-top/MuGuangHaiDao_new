"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

interface UniPreviewState {
  player: {
    uid: string;
    nickName: string;
    level: number;
    coin: number;
    diamond: number;
    prosperity: number;
    star: number;
    beachLevel: number;
    gachaCount: number;
    env: string;
  };
  buildings: Array<{
    id: number;
    buildingId: number;
    name: string;
    level: number;
    unlocked: boolean;
    incomePerMin: number;
    unclaimedCoin: number;
    workerName: string;
  }>;
  mushrooms: Array<{
    mushroomUid: string;
    name: string;
    rare: string;
    star: number;
    level: number;
    score: number;
    fetterGroup: string;
  }>;
  missions: Array<{
    id: number;
    title: string;
    missionType: string;
    rewardCoin: number;
    rewardDiamond: number;
  }>;
}

const UNIAPP_FILES_DOC = [
  {
    path: "uniapp/manifest.json",
    desc: "UniApp 多端应用清单（配置微信小程序 mp-weixin、H5、App 端参数，敏感 AppID 采用占位符约定）",
  },
  {
    path: "uniapp/pages.json",
    desc: "UniApp 页面路由与底部 TabBar 配置（对齐原包 UIPanels.ts 与 BottomTabPanel.ts 五大主场景）",
  },
  {
    path: "uniapp/src/config/env.ts",
    desc: "复用原包 EnvConf.ts 与 Env.ts 的多环境配置映射（local / wxtest / beta / onlineWx / onlineWxTw）",
  },
  {
    path: "uniapp/src/utils/request.ts",
    desc: "复用原包 Http.ts / LoginApi.ts / ProtocolDefMgr.ts 的跨端统一请求封装（uni.request + C2LS 协议派发 + GM 请求头）",
  },
  {
    path: "uniapp/src/store/player.ts",
    desc: "复用原包 PlayerData.ts 与 GameModules.ts 的响应式状态中心",
  },
  {
    path: "uniapp/src/pages/island/index.vue",
    desc: "海岛主城与生产建筑页（一键收菜、建筑升级、迷雾扩建、每日签到）",
  },
  {
    path: "uniapp/src/pages/cultivate/index.vue",
    desc: "菇菇孵化舱、双亲基因培育室 (UIPeiYu) 与三国名将菇图鉴页",
  },
  {
    path: "uniapp/src/pages/port/index.vue",
    desc: "港口贸易船 (UIPortPanel)、居民订单 (MrOrderHall)、雷达派遣与组队远征页",
  },
  {
    path: "uniapp/src/pages/beach/index.vue",
    desc: "暮光沙滩夺宝 (BoxLand) 与小队领地争夺战 (TerritoryWar) 页",
  },
  {
    path: "uniapp/src/pages/gm/index.vue",
    desc: "移动端内置 GM 调试抽屉 (DebugGmPanel + 223 TestSpecificLoginPanel)",
  },
];

export default function UniAppPreviewPage() {
  const [data, setData] = useState<UniPreviewState | null>(null);
  const [tab, setTab] = useState<
    "island" | "cultivate" | "port" | "beach" | "gm"
  >("island");
  const [tip, setTip] = useState<string>("");

  const loadData = useCallback(async () => {
    const res = await fetch("/api/state?uid=u_muguang_10001", {
      cache: "no-store",
    });
    const json = await res.json();
    if (json.err_code === 0) {
      setData(json.data);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const sendProto = async (
    proto: string,
    payload: Record<string, unknown> = {}
  ) => {
    const res = await fetch("/api/island/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uid: "u_muguang_10001", proto, ...payload }),
    });
    const json = await res.json();
    setTip(json.message || json.err_msg || "执行完成");
    await loadData();
  };

  const sendGm = async (
    func: string,
    payload: Record<string, unknown> = {}
  ) => {
    const res = await fetch(`/api/admin/v2/user_gm_item/${func}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        uid: "u_muguang_10001",
        operatorRole: "super_admin",
        ...payload,
      }),
    });
    const json = await res.json();
    setTip(json.message || json.err_msg || "GM 执行完成");
    await loadData();
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/90 px-4 py-3">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-white">
              📱 暮光海岛 · UniApp 跨端工程架构与 750×1334 竖屏真机联调预览
            </h1>
            <p className="text-xs text-slate-400">
              工作区 `uniapp/` 完整跨端工程 + 实时共享 Next.js & PostgreSQL 同源 API 服务
            </p>
          </div>
          <div className="flex gap-2 text-xs">
            <Link
              href="/"
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-slate-200 hover:border-amber-400"
            >
              ← 返回全栈工作台 (/)
            </Link>
            <Link
              href="/admin"
              className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-cyan-300"
            >
              🛠️ 打开 GM 管理后台 (/admin)
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-6 lg:grid-cols-12">
        {/* 左侧：750x1334 比例竖屏小程序模拟器 */}
        <div className="flex justify-center lg:col-span-5">
          <div className="flex h-[740px] w-[380px] flex-col overflow-hidden rounded-[36px] border-4 border-slate-700 bg-slate-900 shadow-[0_25px_70px_rgba(0,0,0,0.75)]">
            {/* 微信小程序胶囊顶栏 */}
            <div className="flex items-center justify-between bg-slate-950 px-4 py-3 text-xs">
              <span className="font-bold text-amber-300">
                🏝️ 暮光海岛 ({data?.player.env || "onlineWx"})
              </span>
              <span className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-[11px] text-slate-300">
                ••• | ◎
              </span>
            </div>

            {/* 玩家顶部资源条 */}
            {data && (
              <div className="grid grid-cols-4 gap-1 border-b border-slate-800 bg-slate-950/80 px-3 py-2 text-[11px]">
                <div className="text-amber-300">
                  🪙 {Number(data.player.coin).toLocaleString()}
                </div>
                <div className="text-cyan-300">💎 {data.player.diamond}</div>
                <div className="text-emerald-300">
                  🌿 {data.player.prosperity}
                </div>
                <div className="text-yellow-300">⭐ Lv.{data.player.level}</div>
              </div>
            )}

            {tip && (
              <div className="bg-amber-500/20 px-3 py-1.5 text-[11px] text-amber-200">
                🔔 {tip}
              </div>
            )}

            {/* 竖屏内容滚动区 */}
            <div className="flex-1 space-y-3 overflow-y-auto p-3 text-xs">
              {tab === "island" && data && (
                <>
                  <div className="flex items-center justify-between rounded-xl bg-gradient-to-r from-amber-500/20 to-orange-500/10 p-3">
                    <div>
                      <p className="font-bold text-white">
                        {data.player.nickName}
                      </p>
                      <p className="text-[11px] text-slate-300">
                        UID: {data.player.uid}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => sendProto("CollectProductionBuilding")}
                      className="rounded-lg bg-amber-500 px-2.5 py-1.5 font-bold text-slate-950"
                    >
                      一键收币
                    </button>
                  </div>
                  {data.buildings.map((b) => (
                    <div
                      key={b.id}
                      className="rounded-xl border border-slate-800 bg-slate-950/80 p-3"
                    >
                      <div className="flex justify-between">
                        <span className="font-bold text-white">{b.name}</span>
                        <span className="text-emerald-300">Lv.{b.level}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400">
                        产出 +{b.incomePerMin}/分 · 待收 {b.unclaimedCoin} ·
                        驻守: {b.workerName}
                      </p>
                      <div className="mt-2 flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            sendProto("CollectProductionBuilding", {
                              buildingId: b.buildingId,
                            })
                          }
                          className="flex-1 rounded bg-emerald-500/20 py-1 text-emerald-300"
                        >
                          收获
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            sendProto("ProductionBuildingLevelUp", {
                              buildingId: b.buildingId,
                            })
                          }
                          className="flex-1 rounded bg-amber-500/20 py-1 text-amber-300"
                        >
                          升级/扩建
                        </button>
                      </div>
                    </div>
                  ))}
                </>
              )}

              {tab === "cultivate" && data && (
                <>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        sendProto("MushroomGachaDraw", { count: 1 })
                      }
                      className="flex-1 rounded-xl bg-purple-500 py-2 font-bold text-white"
                    >
                      🥚 单抽孵化
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        sendProto("MushroomGachaDraw", { count: 5 })
                      }
                      className="flex-1 rounded-xl bg-amber-500 py-2 font-bold text-slate-950"
                    >
                      ✨ 五连孵化
                    </button>
                  </div>
                  {data.mushrooms.map((m) => (
                    <div
                      key={m.mushroomUid}
                      className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/80 p-3"
                    >
                      <div>
                        <p className="font-bold text-white">
                          [{m.rare}] {m.name} {"★".repeat(m.star)}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          评分 {m.score} · {m.fetterGroup}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          sendProto("Cultivate", {
                            mushroomUid: m.mushroomUid,
                          })
                        }
                        className="rounded-lg bg-purple-500/25 px-2.5 py-1.5 text-purple-200"
                      >
                        培育升星
                      </button>
                    </div>
                  ))}
                </>
              )}

              {tab === "port" && data && (
                <>
                  {data.missions.map((ms) => (
                    <div
                      key={ms.id}
                      className="rounded-xl border border-slate-800 bg-slate-950/80 p-3"
                    >
                      <p className="font-bold text-white">{ms.title}</p>
                      <p className="mt-1 text-[11px] text-amber-300">
                        奖励: +{ms.rewardCoin}币 / +{ms.rewardDiamond}钻
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          sendProto("MissionOperate", { missionId: ms.id })
                        }
                        className="mt-2 w-full rounded-lg bg-cyan-500 py-1.5 font-bold text-slate-950"
                      >
                        提交并领奖
                      </button>
                    </div>
                  ))}
                </>
              )}

              {tab === "beach" && data && (
                <div className="space-y-3">
                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                    <p className="font-bold text-white">
                      🏖️ 暮光沙滩 Lv.{data.player.beachLevel}
                    </p>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          sendProto("BeachOperate", { subAction: "upgrade" })
                        }
                        className="flex-1 rounded-lg bg-amber-500 py-1.5 font-bold text-slate-950"
                      >
                        升级沙滩
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          sendProto("BeachOperate", {
                            subAction: "use_card",
                            cardItemId: 303,
                          })
                        }
                        className="flex-1 rounded-lg bg-orange-500 py-1.5 font-bold text-slate-950"
                      >
                        使用抢夺卡
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {tab === "gm" && (
                <div className="space-y-2.5">
                  <p className="font-bold text-cyan-300">
                    🛠️ UniApp 端内置 DebugGmPanel 快捷测试
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      sendGm("add_package", { packageKey: "NEWBIE_PACKAGE" })
                    }
                    className="w-full rounded-xl bg-cyan-500 py-2 font-bold text-slate-950"
                  >
                    🎁 发放新手启航包 (NEWBIE_PACKAGE)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      sendGm("add_package", {
                        packageKey: "GRADUATION_PACKAGE",
                      })
                    }
                    className="w-full rounded-xl bg-amber-500 py-2 font-bold text-slate-950"
                  >
                    🎓 发放毕业大礼包 (nodeBtnItemAll)
                  </button>
                  <button
                    type="button"
                    onClick={() => sendGm("set_level", { level: 50 })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-800 py-2 text-slate-200"
                  >
                    ⚡ 一键升至 Lv.50
                  </button>
                </div>
              )}
            </div>

            {/* 底部 BottomTabPanel 导航栏 */}
            <div className="grid grid-cols-5 border-t border-slate-800 bg-slate-950 py-2 text-center text-[11px]">
              {[
                { id: "island", icon: "🏝️", name: "主岛" },
                { id: "cultivate", icon: "🍄", name: "培育" },
                { id: "port", icon: "⛵", name: "港口" },
                { id: "beach", icon: "🏖️", name: "夺宝" },
                { id: "gm", icon: "🛠️", name: "GM台" },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    setTab(
                      item.id as
                        | "island"
                        | "cultivate"
                        | "port"
                        | "beach"
                        | "gm"
                    )
                  }
                  className={`flex flex-col items-center ${
                    tab === item.id ? "font-bold text-amber-400" : "text-slate-400"
                  }`}
                >
                  <span className="text-base">{item.icon}</span>
                  <span>{item.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 右侧：配套 UniApp 工程结构与源码落地说明 */}
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
            <h2 className="text-lg font-bold text-white">
              📂 工作区配套 `uniapp/` 跨端工程结构清单
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              已在当前工程根目录下生成标准 UniApp (Vue 3 + TypeScript) 跨端项目，可直接通过 HBuilderX 或 `@dcloudio/vite-plugin-uni` 编译至微信小程序 (`mp-weixin`)、H5 与 App，并与当前 Next.js 后端共享全套 `/api/*` 接口。
            </p>
            <div className="mt-4 space-y-2.5 text-xs">
              {UNIAPP_FILES_DOC.map((f) => (
                <div
                  key={f.path}
                  className="rounded-xl border border-slate-800 bg-slate-950/80 p-3"
                >
                  <p className="font-mono font-bold text-emerald-300">
                    {f.path}
                  </p>
                  <p className="mt-1 text-slate-300">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
