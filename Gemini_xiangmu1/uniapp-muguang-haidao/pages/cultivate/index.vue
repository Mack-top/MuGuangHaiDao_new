<template>
  <view class="container">
    <!-- Incubation House Header (CultivateManager.ts) -->
    <view class="card">
      <view class="row-between">
        <text class="title">🥚 露珠蘑菇孵化屋 (Lv.{{ player?.gachaLevel || 4 }})</text>
        <text class="sub">累计孵化: {{ player?.gachaCount || 0 }} 次</text>
      </view>
      <button class="btn-hatch" @click="onHatchMushroom">
        ✨ 消耗10滴晨曦露珠 (#4006) 立即孵化高阶蘑菇精
      </button>
    </view>

    <!-- Mushroom Codex & Roster (MrBookManager.ts & UIMushroomRoom.ts) -->
    <view class="section-title">🍄 蘑菇精图鉴与培育室 (GDMushroom)</view>
    <view class="card" v-for="mr in mushrooms" :key="mr.mrUid">
      <view class="row-between">
        <text class="mr-name">[{{ mr.rare }}] {{ mr.name }} ({{ mr.stars }}★)</text>
        <text class="mr-score">评分: {{ mr.score }}</text>
      </view>
      <view class="mr-attrs">
        <text>毒性: {{ mr.toxicity }} | 美味: {{ mr.delicious }} | 营养: {{ mr.nutrition }}</text>
      </view>
      <view class="mr-meta">
        <text>套装: {{ mr.themeName }} | 岗位: {{ mr.assignedSlot }}</text>
      </view>
      <view class="action-row">
        <button class="btn-cultivate" @click="onCultivate(mr.mrUid)">
          🧬 合作繁育升星 (BreedFriend)
        </button>
        <button class="btn-release" @click="onRelease(mr.mrUid)">
          🍃 放生回收露珠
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
      mushrooms: []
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
        this.mushrooms = res.mushrooms || [];
      }
    },
    async onHatchMushroom() {
      const res = await GamePlayNetMgr.sendProto(
        ProtoDef.MushroomGachaDraw,
        GameModules.activeUid,
        {}
      );
      if (typeof uni !== "undefined" && uni.showToast) {
        uni.showToast({ title: res.message || "孵化完成", icon: "none" });
      }
      this.refreshState();
    },
    async onCultivate(mrUid) {
      const res = await GamePlayNetMgr.sendProto(
        ProtoDef.Cultivate,
        GameModules.activeUid,
        { mrUid }
      );
      if (typeof uni !== "undefined" && uni.showToast) {
        uni.showToast({ title: res.message || "升星成功", icon: "none" });
      }
      this.refreshState();
    },
    async onRelease(mrUid) {
      const res = await GamePlayNetMgr.sendProto(
        ProtoDef.DecomposeMushroom,
        GameModules.activeUid,
        { mrUid }
      );
      if (typeof uni !== "undefined" && uni.showToast) {
        uni.showToast({ title: res.message || "已放生", icon: "none" });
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
.sub { font-size: 24rpx; color: #38bdf8; }
.btn-hatch { margin-top: 20rpx; background: linear-gradient(135deg, #f59e0b, #ea580c); color: #fff; font-size: 26rpx; border-radius: 12rpx; }
.section-title { font-size: 30rpx; font-weight: bold; margin: 20rpx 0; color: #fbbf24; }
.mr-name { font-size: 28rpx; font-weight: bold; color: #f8fafc; }
.mr-score { font-size: 26rpx; color: #fbbf24; font-weight: bold; }
.mr-attrs, .mr-meta { font-size: 24rpx; color: #94a3b8; margin-top: 8rpx; }
.action-row { display: flex; gap: 16rpx; margin-top: 16rpx; }
.btn-cultivate { flex: 2; background: #8b5cf6; color: #fff; font-size: 24rpx; border-radius: 10rpx; }
.btn-release { flex: 1; background: #475569; color: #cbd5e1; font-size: 24rpx; border-radius: 10rpx; }
</style>
