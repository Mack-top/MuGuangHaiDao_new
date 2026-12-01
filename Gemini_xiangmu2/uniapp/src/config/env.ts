/**
 * 复用原包 EnvConf.ts & Env.ts 的多环境配置
 */
export enum ENV {
  local = "local",
  betaK3s = "betaK3s",
  wxtest = "wxtest",
  beta = "beta",
  onlineWx = "onlineWx",
  onlineWxTw = "onlineWxTw",
}

export const envMap: Record<
  ENV,
  {
    env: ENV;
    gameId: string;
    apiBaseUrl: string;
    gmHost: string;
  }
> = {
  [ENV.local]: {
    env: ENV.local,
    gameId: "671f5853452adbfaef100e20",
    apiBaseUrl: "http://127.0.0.1:3000",
    gmHost: "http://127.0.0.1:3000/api/admin/v2/user_gm_item",
  },
  [ENV.betaK3s]: {
    env: ENV.betaK3s,
    gameId: "671f5853452adbfaef100e20",
    apiBaseUrl: "http://127.0.0.1:3000",
    gmHost: "http://127.0.0.1:3000/api/admin/v2/user_gm_item",
  },
  [ENV.wxtest]: {
    env: ENV.wxtest,
    gameId: "671f5853452adbfaef100e20",
    apiBaseUrl: "http://127.0.0.1:3000",
    gmHost: "http://127.0.0.1:3000/api/admin/v2/user_gm_item",
  },
  [ENV.beta]: {
    env: ENV.beta,
    gameId: "68bfe4c68b62fb427c8e96c0",
    apiBaseUrl: "http://127.0.0.1:3000",
    gmHost: "http://127.0.0.1:3000/api/admin/v2/user_gm_item",
  },
  [ENV.onlineWx]: {
    env: ENV.onlineWx,
    gameId: "688ae3e6c9a7d5abbc4e8afb",
    apiBaseUrl: "http://127.0.0.1:3000",
    gmHost: "http://127.0.0.1:3000/api/admin/v2/user_gm_item",
  },
  [ENV.onlineWxTw]: {
    env: ENV.onlineWxTw,
    gameId: "688ae3e6c9a7d5abbc4e8afb",
    apiBaseUrl: "http://127.0.0.1:3000",
    gmHost: "http://127.0.0.1:3000/api/admin/v2/user_gm_item",
  },
};

let currentEnv: ENV = ENV.onlineWx;

export function setGameEnv(env: ENV) {
  currentEnv = env;
}

export function getEnvConfig() {
  return envMap[currentEnv];
}
