// Reverse-engineered from chunks:///_virtual/Http.ts, LoginApi.ts & ProtocolDefMgr.ts
import { getEnvConfig } from "./env.js";

export const ProtoDef = {
  CollectProductionBuilding: "CollectProductionBuilding",
  ProductionBuildingLevelUp: "ProductionBuildingLevelUp",
  MushroomGachaDraw: "MushroomGachaDraw",
  Cultivate: "Cultivate",
  BreedFriendBreed: "BreedFriendBreed",
  DecomposeMushroom: "DecomposeMushroom",
  BoxUpgradeBeach: "BoxUpgradeBeach",
  DispatchTask: "DispatchTask",
  BoxCheerAssist: "BoxCheerAssist",
  ClaimTaskReward: "ClaimTaskReward",
  TerritoryWarAction: "TerritoryWarAction",
  SignIn: "SignIn",
  ActivityClaimBattlePassReward: "ActivityClaimBattlePassReward",
  UseRedeemCode: "UseRedeemCode",
};

export function uniRequest({ url, method = "GET", data = {}, header = {} }) {
  const cfg = getEnvConfig();
  const fullUrl = url.startsWith("http") ? url : `${cfg.apiBase}${url}`;
  return new Promise((resolve, reject) => {
    if (typeof uni !== "undefined" && uni.request) {
      uni.request({
        url: fullUrl,
        method,
        data,
        header: {
          "content-type": "application/json",
          ...header,
        },
        success: (res) => resolve(res.data),
        fail: (err) => reject(err),
      });
    } else {
      fetch(fullUrl, {
        method,
        headers: { "content-type": "application/json", ...header },
        body: method === "GET" ? undefined : JSON.stringify(data),
      })
        .then((r) => r.json())
        .then(resolve)
        .catch(reject);
    }
  });
}

export const LoginApi = {
  async wxLogin(uid = "10086001") {
    const cfg = getEnvConfig();
    return uniRequest({
      url: "/api/user/login",
      method: "POST",
      data: {
        gameId: cfg.gameId,
        platform: 1,
        code: `wx_login_${uid}`,
        uid,
      },
    });
  },
};

export const GamePlayNetMgr = {
  async sendProto(proto, uid, params = {}) {
    return uniRequest({
      url: "/api/proto",
      method: "POST",
      data: { proto, uid, params },
    });
  },
  async sendGm(gmCommand, operatorUid, targetUid, payload = {}) {
    const cfg = getEnvConfig();
    return uniRequest({
      url: "/api/admin/gm",
      method: "POST",
      header: {
        ad_sec_v2: cfg.secKey || "osi-dhf0eiw-bg0iwbsoidiv",
      },
      data: {
        gmCommand,
        operatorUid,
        targetUid,
        payload,
      },
    });
  },
};
