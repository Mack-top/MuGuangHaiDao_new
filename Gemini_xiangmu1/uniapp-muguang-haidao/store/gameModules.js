// Reverse-engineered from chunks:///_virtual/GameModules.ts & PlayerData.ts
import { uniRequest } from "../utils/http.js";

export const GameModules = {
  activeUid: "10086001",
  state: null,
  registeredModules: [
    "Player",
    "Launcher",
    "Mix",
    "Setting",
    "Social",
    "Land",
    "Func",
    "GamePlay",
    "Box",
    "Rank",
    "Mail",
    "Shop",
    "MrOrder",
    "Radar",
    "Gift",
    "Visit",
    "SignIn",
    "BreedF",
    "Prosperity",
    "BoxMine",
    "Contest",
    "BoxContest",
    "SubScription",
  ],
  init() {
    console.log(
      `[GameModules] Registered ${this.registeredModules.length} core modules:`,
      this.registeredModules.join(", ")
    );
  },
  async fetchFullState(uid) {
    if (uid) this.activeUid = uid;
    const data = await uniRequest({
      url: `/api/state?uid=${encodeURIComponent(this.activeUid)}`,
      method: "GET",
    });
    this.state = data;
    return data;
  },
};
