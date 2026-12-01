<template>
  <view class="container">
    <view class="card">
      <view class="section-title">🛠️ DebugGmPanel 调试台 (/admin/v2/user_gm_item)</view>
      <view class="form-row">
        <input class="input" v-model="itemId" placeholder="目标道具ID (如 2, 3, 4006)" />
        <input class="input" v-model="itemCount" placeholder="发放数量 (如 10000)" />
      </view>
      <view class="action-row">
        <button class="btn-gm" @click="onAddItem">➕ 发放道具 (add_item)</button>
        <button class="btn-gm-preset" @click="onPresetPack('grad_pack')">🎁 毕业大礼包 (_e)</button>
      </view>
      <view class="action-row">
        <button class="btn-gm-sub" @click="onSkipTasks">⏭️ 跳过全部前置任务 (10591)</button>
        <button class="btn-gm-sub" @click="onUnlockBeach">🏖️ 一键解锁38级沙滩</button>
      </view>
    </view>

    <!-- GM Audit Log List -->
    <view class="section-title">📜 GM 指令执行审计日志</view>
    <view class="card" v-for="log in logs" :key="log.id">
      <view class="row-between">
        <text class="cmd">{{ log.gmCommand }} ({{ log.operatorRole }})</text>
        <text class="status">{{ log.resultStatus }}</text>
      </view>
      <view class="msg">{{ log.resultMessage }}</view>
    </view>
  </view>
</template>

<script>
import { GameModules } from "../../store/gameModules.js";
import { GamePlayNetMgr } from "../../utils/http.js";

export default {
  data() {
    return {
      itemId: "4006",
      itemCount: "100",
      logs: []
    };
  },
  onShow() {
    this.refreshState();
  },
  methods: {
    async refreshState() {
      const res = await GameModules.fetchFullState();
      if (res && res.ok) {
        this.logs = res.gmAuditLogs || [];
      }
    },
    async onAddItem() {
      const res = await GamePlayNetMgr.sendGm(
        "add_item",
        GameModules.activeUid,
        GameModules.activeUid,
        { itemId: Number(this.itemId), itemCount: Number(this.itemCount) }
      );
      if (typeof uni !== "undefined" && uni.showToast) {
        uni.showToast({ title: res.message || "GM指令已执行", icon: "none" });
      }
      this.refreshState();
    },
    async onPresetPack(packKey) {
      const res = await GamePlayNetMgr.sendGm(
        "preset_pack",
        GameModules.activeUid,
        GameModules.activeUid,
        { packKey }
      );
      if (typeof uni !== "undefined" && uni.showToast) {
        uni.showToast({ title: res.message || "礼包已发放", icon: "none" });
      }
      this.refreshState();
    },
    async onSkipTasks() {
      const res = await GamePlayNetMgr.sendGm(
        "claim_task",
        GameModules.activeUid,
        GameModules.activeUid,
        { taskId: 10591 }
      );
      if (typeof uni !== "undefined" && uni.showToast) {
        uni.showToast({ title: res.message || "已跳过任务", icon: "none" });
      }
      this.refreshState();
    },
    async onUnlockBeach() {
      const res = await GamePlayNetMgr.sendGm(
        "unlock_beach",
        GameModules.activeUid,
        GameModules.activeUid,
        { beachLevel: 38 }
      );
      if (typeof uni !== "undefined" && uni.showToast) {
        uni.showToast({ title: res.message || "已解锁沙滩", icon: "none" });
      }
      this.refreshState();
    }
  }
};
</script>

<style scoped>
.container { padding: 24rpx; }
.section-title { font-size: 28rpx; font-weight: bold; margin: 16rpx 0; color: #fbbf24; }
.form-row, .action-row { display: flex; gap: 14rpx; margin-top: 14rpx; }
.input { flex: 1; background: #0f172a; border: 1px solid #334155; border-radius: 10rpx; padding: 12rpx; color: #fff; font-size: 24rpx; }
.btn-gm { flex: 1; background: #f59e0b; color: #0f172a; font-weight: bold; font-size: 24rpx; border-radius: 10rpx; }
.btn-gm-preset { flex: 1; background: #10b981; color: #fff; font-size: 24rpx; border-radius: 10rpx; }
.btn-gm-sub { flex: 1; background: #334155; color: #e2e8f0; font-size: 22rpx; border-radius: 10rpx; }
.row-between { display: flex; justify-content: space-between; align-items: center; }
.cmd { font-size: 24rpx; font-weight: bold; color: #38bdf8; }
.status { font-size: 22rpx; color: #10b981; }
.msg { font-size: 22rpx; color: #cbd5e1; margin-top: 8rpx; }
</style>
