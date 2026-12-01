<template>
  <view class="container">
    <!-- Golden Beach Population Header (BoxModule.ts & GDBeachPopulation) -->
    <view class="card">
      <view class="row-between">
        <text class="title">🏖️ 黄金沙滩营地 (Lv.{{ player?.beachLevel || 12 }}/38)</text>
        <button class="btn-beach" @click="onUpgradeBeach">升级沙滩人口</button>
      </view>
    </view>

    <!-- Tasks: TradeShip, Radar, BeachBox, CrystalMine, Expedition, MrOrder -->
    <view class="section-title">⛵ 远洋贸易船·雷达探测·深渊晶矿</view>
    <view class="card" v-for="tsk in tasks" :key="tsk.taskUid">
      <view class="row-between">
        <text class="tsk-module">[{{ tsk.taskModule }}] {{ tsk.difficulty }}</text>
        <text class="tsk-status">{{ tsk.status }}</text>
      </view>
      <view class="tsk-title">{{ tsk.title }}</view>
      <view class="tsk-meta">
        奖励: {{ tsk.rewardItemName }} ×{{ tsk.rewardCount }} | 好友助威: {{ tsk.assistCount }} 次
      </view>
      <view class="action-row">
        <button class="btn-assist" @click="onDispatchOrAssist(tsk.taskUid)">
          📣 派遣/好友助威加速
        </button>
        <button class="btn-claim" @click="onClaimTask(tsk.taskUid)">
          🎁 领取奖励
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
      tasks: []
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
        this.tasks = res.tasks || [];
      }
    },
    async onUpgradeBeach() {
      const res = await GamePlayNetMgr.sendProto(
        ProtoDef.BoxUpgradeBeach,
        GameModules.activeUid,
        {}
      );
      if (typeof uni !== "undefined" && uni.showToast) {
        uni.showToast({ title: res.message || "沙滩已升级", icon: "none" });
      }
      this.refreshState();
    },
    async onDispatchOrAssist(taskUid) {
      const res = await GamePlayNetMgr.sendProto(
        ProtoDef.BoxCheerAssist,
        GameModules.activeUid,
        { taskUid }
      );
      if (typeof uni !== "undefined" && uni.showToast) {
        uni.showToast({ title: res.message || "助威成功", icon: "none" });
      }
      this.refreshState();
    },
    async onClaimTask(taskUid) {
      const res = await GamePlayNetMgr.sendProto(
        ProtoDef.ClaimTaskReward,
        GameModules.activeUid,
        { taskUid }
      );
      if (typeof uni !== "undefined" && uni.showToast) {
        uni.showToast({ title: res.message || "领奖成功", icon: "none" });
      }
      this.refreshState();
    }
  }
};
</script>

<style scoped>
.container { padding: 24rpx; }
.row-between { display: flex; justify-content: space-between; align-items: center; }
.title { font-size: 30rpx; font-weight: bold; }
.btn-beach { background: #f59e0b; color: #0f172a; font-size: 24rpx; font-weight: bold; border-radius: 10rpx; }
.section-title { font-size: 30rpx; font-weight: bold; margin: 20rpx 0; color: #fbbf24; }
.tsk-module { font-size: 24rpx; color: #38bdf8; font-weight: bold; }
.tsk-status { font-size: 24rpx; color: #10b981; }
.tsk-title { font-size: 28rpx; font-weight: bold; margin: 10rpx 0; }
.tsk-meta { font-size: 24rpx; color: #94a3b8; }
.action-row { display: flex; gap: 16rpx; margin-top: 16rpx; }
.btn-assist { flex: 1; background: #0284c7; color: #fff; font-size: 24rpx; border-radius: 10rpx; }
.btn-claim { flex: 1; background: #10b981; color: #fff; font-size: 24rpx; border-radius: 10rpx; }
</style>
