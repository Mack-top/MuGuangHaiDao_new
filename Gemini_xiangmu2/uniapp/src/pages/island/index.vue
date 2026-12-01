<template>
  <view class="container">
    <view class="header-card" v-if="playerStore.player">
      <text class="title">🏝️ {{ playerStore.player.nickName }} (Lv.{{ playerStore.player.level }})</text>
      <view class="stats">
        <text>🪙 菇菇币: {{ playerStore.player.coin }}</text>
        <text>💎 钻石: {{ playerStore.player.diamond }}</text>
        <text>🌿 繁荣度: {{ playerStore.player.prosperity }}</text>
      </view>
      <button class="btn-primary" @click="collectAll">一键收取全岛建筑金币</button>
    </view>

    <view class="list">
      <view class="card" v-for="bld in playerStore.buildings" :key="bld.id">
        <view class="row">
          <text class="name">{{ bld.name }}</text>
          <text class="lvl">Lv.{{ bld.level }}</text>
        </view>
        <text class="desc">产出: +{{ bld.incomePerMin }}/分 · 待收: {{ bld.unclaimedCoin }} · 驻守: {{ bld.workerName }}</text>
        <view class="actions">
          <button size="mini" @click="collectOne(bld.buildingId)">收获</button>
          <button size="mini" @click="upgradeOne(bld.buildingId)">升级/扩建</button>
        </view>
      </view>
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

async function collectAll() {
  const res = await sendIslandProto(playerStore.uid, "CollectProductionBuilding");
  uni.showToast({ title: res.message || "收获成功", icon: "none" });
  await playerStore.syncState();
}

async function collectOne(buildingId: number) {
  const res = await sendIslandProto(playerStore.uid, "CollectProductionBuilding", { buildingId });
  uni.showToast({ title: res.message || "收获成功", icon: "none" });
  await playerStore.syncState();
}

async function upgradeOne(buildingId: number) {
  const res = await sendIslandProto(playerStore.uid, "ProductionBuildingLevelUp", { buildingId });
  uni.showToast({ title: res.message || "升级成功", icon: "none" });
  await playerStore.syncState();
}
</script>

<style scoped>
.container { padding: 24rpx; }
.header-card { background: #1e293b; padding: 24rpx; border-radius: 20rpx; margin-bottom: 24rpx; }
.title { font-size: 32rpx; font-weight: bold; color: #fbbf24; }
.stats { display: flex; justify-content: space-between; margin: 16rpx 0; font-size: 24rpx; }
.card { background: #0f172a; padding: 24rpx; border-radius: 16rpx; margin-bottom: 16rpx; border: 1px solid #334155; }
.row { display: flex; justify-content: space-between; font-weight: bold; }
.desc { font-size: 22rpx; color: #94a3b8; margin: 12rpx 0; display: block; }
.actions { display: flex; gap: 16rpx; }
</style>
