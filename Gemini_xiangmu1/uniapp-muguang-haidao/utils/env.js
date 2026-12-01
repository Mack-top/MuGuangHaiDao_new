// Reverse-engineered from chunks:///_virtual/Env.ts (build 223)
export const OnlineSharePlacementId = {
  Test: "share_cro53u0tn700",
  BoxCheerUp: "share_7h565526r064",
  JoinExpedition: "share_join_expedition",
  ShipHelp: "share_ship_help",
  MineCheerUp: "share_k715avcspb29",
  ContestTeamInvite: "share_nw9vz7luxm61",
  DrawActivityAssist: "share_j5pxo4v94w26",
};

export const envMap = {
  local: {
    env: "local",
    gameId: "671f5853452adbfaef100e20",
    apiBase: "http://localhost:3000",
    host: "https://beta-game-account.easygame2021.com",
    socketHost: "ws://192.168.31.78:7101/ws/player",
  },
  beta: {
    env: "beta",
    projectId: "proj__T8pni3-vQnkkBDV",
    gameId: "68bfe4c68b62fb427c8e96c0",
    apiBase: "http://localhost:3000",
    host: "https://beta-game-account.easygame2021.com",
    socketHost: "wss://beta-game-mushroom-2.easygame2021.com/mushroom/ws/player",
    gmHost: "/api/admin/v2/user_gm_item",
    secKey: "beta-admin-secret",
    sharePlacementMap: OnlineSharePlacementId,
  },
  onlineWx: {
    env: "onlineWx",
    projectId: "proj__T8pni3-vQnkkBDV",
    gameId: "688ae3e6c9a7d5abbc4e8afb",
    apiBase: "http://localhost:3000",
    host: "https://game-account.easygame2021.com",
    cfgHost: "https://incubator-static.easygame2021.com/mix-game/",
    socketHost: "wss://game-mushroom.easygame2021.com/mushroom/ws/player",
    gmHost: "/api/admin/v2/user_gm_item",
    wxAppId: "wx40672c6f884bb771",
    sharePlacementMap: OnlineSharePlacementId,
  },
};

let currentEnvKey = "onlineWx";

export function setGameEnv(envKey = "onlineWx") {
  if (envMap[envKey]) {
    currentEnvKey = envKey;
  }
}

export function getEnvConfig() {
  return envMap[currentEnvKey] || envMap.onlineWx;
}
