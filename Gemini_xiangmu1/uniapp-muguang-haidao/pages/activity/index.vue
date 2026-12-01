<template>
  <view class="container">
    <!-- SignIn & BattlePass Card -->
    <view class="card">
      <view class="section-title">📅 七日签到与赛季战令 (BattlePass Stage {{ player?.battlePassStage || 8 }}/30)</view>
      <view class="action-row">
        <button class="btn-sign" @click="onSignIn">
          ✍️ 每日签到 (已签 {{ player?.signInDays || 5 }}/7 天)
        </button>
        <button class="btn-bp" @click="onClaimBattlePass">
          🏆 提升战令并领奖
        </button>
      </view>
      <view class="redeem-row">
        <input class="input" v-model="redeemCode" placeholder="输入礼包码 如 MUGUANG223" />
        <button class="btn-redeem" @click="onRedeem">兑换礼包码</button>
      </view>
    </view>

    <!-- Warehouse Items (UIWarehousepanel.ts & GDItem) -->
    <view class="section-title">🎒 海岛背包仓库 (UIWarehousepanel)</view>
    <view class="card" v-for="item in items" :key="item.itemId">
      <view class="row-between">
        <text class="item-name">[#{{ item.itemId }}] {{ item.itemName }}</text>
        <text class="item-cnt">×{{ item.count }}</text>
      </view>
      <view class="item-desc">{{ item.description }}</view>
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
      items: [],
      redeemCode: "MUGUANG223"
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
        this.items = res.items || [];
      }
    },
    async onSignIn() {
      const res = await GamePlayNetMgr.sendProto(
        ProtoDef.SignIn,
        GameModules.activeUid,
        {}
      );
      if (typeof uni !== "undefined" && uni.showToast) {
        uni.showToast({ title: res.message || "签到成功", icon: "none" });
      }
      this.refreshState();
    },
    async onClaimBattlePass() {
      const res = await GamePlayNetMgr.sendProto(
        ProtoDef.ActivityClaimBattlePassReward,
        GameModules.activeUid,
        {}
      );
      if (typeof uni !== "undefined" && uni.showToast) {
        uni.showToast({ title: res.message || "领取成功", icon: "none" });
      }
      this.refreshState();
    },
    async onRedeem() {
      const res = await GamePlayNetMgr.sendProto(
        ProtoDef.UseRedeemCode,
        GameModules.activeUid,
        { code: this.redeemCode }
      );
      if (typeof uni !== "undefined" && uni.showToast) {
        uni.showToast({ title: res.message || "兑换成功", icon: "none" });
      }
      this.refreshState();
    }
  }
};
</script>

<style scoped>
.container { padding: 24rpx; }
.section-title { font-size: 30rpx; font-weight: bold; margin: 16rpx 0; color: #fbbf24; }
.row-between { display: flex; justify-content: space-between; align-items: center; }
.action-row, .redeem-row { display: flex; gap: 16rpx; margin-top: 16rpx; }
.btn-sign { flex: 1; background: #10b981; color: #fff; font-size: 24rpx; border-radius: 10rpx; }
.btn-bp { flex: 1; background: #f59e0b; color: #0f172a; font-weight: bold; font-size: 24rpx; border-radius: 10rpx; }
.input { flex: 2; background: #0f172a; border: 1px solid #334155; border-radius: 10rpx; padding: 12rpx; color: #fff; font-size: 24rpx; }
.btn-redeem { flex: 1; background: #6366f1; color: #fff; font-size: 24rpx; border-radius: 10rpx; }
.item-name { font-size: 26rpx; font-weight: bold; }
.item-cnt { font-size: 26rpx; color: #38bdf8; font-weight: bold; }
.item-desc { font-size: 22rpx; color: #94a3b8; margin-top: 8rpx; }
</style>
