<template>
  <view class="container">
    <view class="section-title">⚔️ 海岛争夺战 (TerritoryWar · 期次 S223_2026_W48)</view>
    <view class="card" v-for="team in teams" :key="team.teamCode">
      <view class="row-between">
        <text class="team-name">#{{ team.rankPosition }} {{ team.teamName }}</text>
        <text class="shield-badge">{{ team.shieldActive ? "🛡️ 护盾开启" : "⚠️ 无护盾" }}</text>
      </view>
      <view class="team-meta">
        队长: {{ team.captainName }} | 成员: {{ team.memberCount }}/{{ team.maxMembers }} | 营地战力: {{ team.campPower }}
      </view>
      <view class="team-score">
        夺宝仓库积分: {{ team.warehouseScore }} (累计掠夺 {{ team.plunderCount }} 次)
      </view>
      <view class="action-row">
        <button class="btn-plunder" @click="onContestAction(team.teamCode, 'plunder')">
          ⚔️ 奇袭夺宝 (+4600分)
        </button>
        <button class="btn-shield" @click="onContestAction(team.teamCode, 'toggle_shield')">
          🛡️ 队长切换护盾
        </button>
        <button class="btn-dist" @click="onContestAction(team.teamCode, 'distribute_warehouse')">
          💰 仓库分红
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
      teams: []
    };
  },
  onShow() {
    this.refreshState();
  },
  methods: {
    async refreshState() {
      const res = await GameModules.fetchFullState();
      if (res && res.ok) {
        this.teams = res.teams || [];
      }
    },
    async onContestAction(teamCode, subAction) {
      const res = await GamePlayNetMgr.sendProto(
        ProtoDef.TerritoryWarAction,
        GameModules.activeUid,
        { teamCode, subAction }
      );
      if (typeof uni !== "undefined" && uni.showToast) {
        uni.showToast({ title: res.message || "操作完成", icon: "none" });
      }
      this.refreshState();
    }
  }
};
</script>

<style scoped>
.container { padding: 24rpx; }
.row-between { display: flex; justify-content: space-between; align-items: center; }
.section-title { font-size: 30rpx; font-weight: bold; margin: 20rpx 0; color: #fbbf24; }
.team-name { font-size: 28rpx; font-weight: bold; }
.shield-badge { font-size: 22rpx; padding: 4rpx 14rpx; border-radius: 999rpx; background: #1e3a8a; color: #93c5fd; }
.team-meta, .team-score { font-size: 24rpx; color: #cbd5e1; margin-top: 8rpx; }
.action-row { display: flex; gap: 12rpx; margin-top: 16rpx; }
.btn-plunder { flex: 1; background: #dc2626; color: #fff; font-size: 22rpx; border-radius: 8rpx; }
.btn-shield { flex: 1; background: #2563eb; color: #fff; font-size: 22rpx; border-radius: 8rpx; }
.btn-dist { flex: 1; background: #d97706; color: #fff; font-size: 22rpx; border-radius: 8rpx; }
</style>
