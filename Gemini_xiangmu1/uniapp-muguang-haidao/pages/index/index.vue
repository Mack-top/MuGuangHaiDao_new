<template>
  <view class="container">
    <!-- Top Player Resource Bar (UIMainPanel.ts) -->
    <view class="card header-bar" v-if="player">
      <view class="row-between">
        <text class="title">{{ player.avatar }} {{ player.nickName }} (Lv.{{ player.userLevel }})</text>
        <text class="badge">繁荣度: {{ player.prosperity }}</text>
      </view>
      <view class="resource-grid">
        <text>⭐ 星星: {{ player.star }}</text>
        <text>🪙 菇菇币: {{ player.coin }}</text>
        <text>💎 钻石: {{ player.diamond }}</text>
        <text>⚡ 体力: {{ player.energy }}</text>
      </view>
    </view>

    <!-- Island Production Buildings (LandModule.ts & BuildsManager.ts) -->
    <view class="section-title">🏝️ 暮光主岛生产建筑 (GDBuilding)</view>
    <view class="card" v-for="bld in buildings" :key="bld.buildingUid">
      <view class="row-between">
        <text class="bld-name">{{ bld.name }}</text>
        <text class="bld-lvl">Lv.{{ bld.level }}/{{ bld.maxLevel }}</text>
      </view>
      <view class="bld-meta">
        <text>区域: {{ bld.areaCode }} | 产能: {{ bld.outputPerHour }}/h | 待收取: {{ bld.unclaimedOutput }}</text>
      </view>
      <view class="action-row">
        <button class="btn-collect" @click="onCollect(bld.buildingUid)">
          收取产出 (+{{ bld.unclaimedOutput }})
        </button>
        <button class="btn-upgrade" @click="onUpgrade(bld.buildingUid)">
          升级建筑 (Lv.{{ bld.level + 1 }})
        </button>
      </view>
    </view>
  </view>
</template>

<script>
import { GameModules } from "../../store/gameModules.js";
import { GamePlayNetMgr, ProtoDef } from "../../utils/http.js";

export default {
  data() {
    return {
      player: null,
      buildings: []
    };
  },
  onShow() {
    this.refreshState();
  },
  methods: {
    async refreshState() {
      const res = await GameModules.fetchFullState();
      if (res && res.ok) {
        this.player = res.currentPlayer;
        this.buildings = res.buildings || [];
      }
    },
    async onCollect(buildingUid) {
      const res = await GamePlayNetMgr.sendProto(
        ProtoDef.CollectProductionBuilding,
        GameModules.activeUid,
        { buildingUid }
      );
      if (typeof uni !== "undefined" && uni.showToast) {
        uni.showToast({ title: res.message || "已收取产出", icon: "none" });
      }
      this.refreshState();
    },
    async onUpgrade(buildingUid) {
      const res = await GamePlayNetMgr.sendProto(
        ProtoDef.ProductionBuildingLevelUp,
        GameModules.activeUid,
        { buildingUid }
      );
      if (typeof uni !== "undefined" && uni.showToast) {
        uni.showToast({ title: res.message || "升级成功", icon: "none" });
      }
      this.refreshState();
    }
  }
};
</script>

<style scoped>
.container { padding: 24rpx; }
.row-between { display: flex; justify-content: space-between; align-items: center; }
.title { font-size: 32rpx; font-weight: bold; color: #f8fafc; }
.badge { background: #f59e0b; color: #0f172a; padding: 6rpx 16rpx; border-radius: 999rpx; font-size: 24rpx; font-weight: bold; }
.resource-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12rpx; margin-top: 16rpx; font-size: 26rpx; color: #cbd5e1; }
.section-title { font-size: 30rpx; font-weight: bold; margin: 20rpx 0; color: #fbbf24; }
.bld-name { font-size: 28rpx; font-weight: bold; }
.bld-lvl { font-size: 24rpx; color: #38bdf8; }
.bld-meta { margin: 12rpx 0; font-size: 24rpx; color: #94a3b8; }
.action-row { display: flex; gap: 16rpx; margin-top: 16rpx; }
.btn-collect { flex: 1; background: #10b981; color: #fff; font-size: 24rpx; border-radius: 10rpx; }
.btn-upgrade { flex: 1; background: #3b82f6; color: #fff; font-size: 24rpx; border-radius: 10rpx; }
</style>
