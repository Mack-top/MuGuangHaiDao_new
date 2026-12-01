<template>
  <view class="container">
    <view class="top-bar">
      <button class="btn-hatch" @click="drawGacha(1)">🥚 单次孵化 (-10露珠)</button>
      <button class="btn-hatch" @click="drawGacha(5)">✨ 五连孵化 (-50露珠)</button>
    </view>

    <view class="card" v-for="mr in playerStore.mushrooms" :key="mr.mushroomUid">
      <view class="row">
        <text class="name">[{{ mr.rare }}] {{ mr.name }} (★{{ mr.star }})</text>
        <text class="score">评分 {{ mr.score }}</text>
      </view>
      <text class="desc">CfgID: {{ mr.configId }} · 羁绊: {{ mr.fetterGroup }}</text>
      <button size="mini" @click="cultivate(mr.mushroomUid)">🧬 双亲基因培育 (Cultivate)</button>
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

async function drawGacha(count: number) {
  const res = await sendIslandProto(playerStore.uid, "MushroomGachaDraw", { count });
  uni.showToast({ title: res.message || "孵化完成", icon: "none" });
  await playerStore.syncState();
}

async function cultivate(mushroomUid: string) {
  const res = await sendIslandProto(playerStore.uid, "Cultivate", { mushroomUid });
  uni.showToast({ title: res.message || "培育成功", icon: "none" });
  await playerStore.syncState();
}
</script>

<style scoped>
.container { padding: 24rpx; }
.top-bar { display: flex; gap: 16rpx; margin-bottom: 24rpx; }
.card { background: #0f172a; padding: 24rpx; border-radius: 16rpx; margin-bottom: 16rpx; border: 1px solid #334155; }
.row { display: flex; justify-content: space-between; font-weight: bold; }
.score { color: #fbbf24; }
.desc { display: block; font-size: 22rpx; color: #94a3b8; margin: 12rpx 0; }
</style>
