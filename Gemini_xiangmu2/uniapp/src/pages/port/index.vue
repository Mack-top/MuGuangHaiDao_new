<template>
  <view class="container">
    <view class="card" v-for="ms in playerStore.missions" :key="ms.id">
      <text class="type">[{{ ms.missionType }}] {{ ms.quality }}</text>
      <text class="title">{{ ms.title }}</text>
      <text class="desc">{{ ms.requirementDesc }}</text>
      <button size="mini" @click="claimMission(ms.id)">⚓ 提交订单并领奖 (+{{ ms.rewardCoin }}币)</button>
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

async function claimMission(missionId: number) {
  const res = await sendIslandProto(playerStore.uid, "MissionOperate", { missionId });
  uni.showToast({ title: res.message || "领奖成功", icon: "none" });
  await playerStore.syncState();
}
</script>

<style scoped>
.container { padding: 24rpx; }
.card { background: #0f172a; padding: 24rpx; border-radius: 16rpx; margin-bottom: 16rpx; border: 1px solid #334155; }
.type { font-size: 22rpx; color: #38bdf8; display: block; }
.title { font-size: 28rpx; font-weight: bold; display: block; margin: 8rpx 0; }
.desc { font-size: 22rpx; color: #94a3b8; display: block; margin-bottom: 16rpx; }
</style>
