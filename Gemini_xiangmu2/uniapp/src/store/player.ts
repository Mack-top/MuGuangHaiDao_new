import { reactive } from "vue";
import { requestApi } from "../utils/request";

/**
 * 复用原包 PlayerData.ts 的响应式数据中心
 */
export const playerStore = reactive({
  uid: "u_muguang_10001",
  player: null as any,
  items: [] as any[],
  mushrooms: [] as any[],
  buildings: [] as any[],
  missions: [] as any[],
  contests: [] as any[],
  async syncState() {
    const res = await requestApi({
      url: `/api/state?uid=${encodeURIComponent(this.uid)}`,
      method: "GET",
    });
    if (res && res.err_code === 0 && res.data) {
      this.player = res.data.player;
      this.items = res.data.items;
      this.mushrooms = res.data.mushrooms;
      this.buildings = res.data.buildings;
      this.missions = res.data.missions;
      this.contests = res.data.contests;
    }
  },
});
