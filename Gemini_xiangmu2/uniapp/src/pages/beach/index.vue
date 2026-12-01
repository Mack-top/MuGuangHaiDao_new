<template>
  <view class="container">
    <view class="card">
      <text class="title">🏖️ 暮光沙滩夺宝 & 小队争夺战 (TerritoryWar)</text>
      <view class="actions">
        <button size="mini" @click="upgradeBeach">🐚 升级沙滩等级</button>
        <button size="mini" @click="useGrabCard">🃏 打出抢夺卡(303)</button>
      </view>
    </view>

    <view class="card" v-for="team in playerStore.contests" :key="team.teamId">
      <text class="title">#{{ team.rank }} {{ team.teamName }} ({{ team.stage }})</text>
      <text class="desc">队长: {{ team.captainName }} · 积分: {{ team.accumulatedScore }} · 搬运数: {{ team.carryResourceCount }}</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { onMounted } from "vue";
import { playerStore } from "../../store/player";
import { sendIslandProto } from "../../utils/request";

onMounted(() => {
  playerStore.syncState();
});

async function upgradeBeach() {
  const res = await sendIslandProto(playerStore.uid, "BeachOperate", { subAction: "upgrade" });
  uni.showToast({ title: res.message || "升级成功", icon: "none" });
  await playerStore.syncState();
}

async function useGrabCard() {
  const res = await sendIslandProto(playerStore.uid, "BeachOperate", { subAction: "use_card", cardItemId: 303 });
  uni.showToast({ title: res.message || "使用成功", icon: "none" });
  await playerStore.syncState();
}
</script>

<style scoped>
.container { padding: 24rpx; }
.card { background: #0f172a; padding: 24rpx; border-radius: 16rpx; margin-bottom: 16rpx; border: 1px solid #334155; }
.title { font-size: 28rpx; font-weight: bold; color: #fbbf24; display: block; margin-bottom: 12rpx; }
.desc { font-size: 22rpx; color: #94a3b8; display: block; }
.actions { display: flex; gap: 16rpx; }
</style>
