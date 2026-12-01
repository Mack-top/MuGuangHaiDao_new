<template>
  <view class="container">
    <view class="card">
      <text class="title">🛠️ DebugGmPanel (GM快捷面板)</text>
      <button class="btn" @click="grantPkg('NEWBIE_PACKAGE')">发放新手礼包 (NEWBIE_PACKAGE)</button>
      <button class="btn" @click="grantPkg('GRADUATION_PACKAGE')">发放毕业大礼包 (nodeBtnItemAll)</button>
      <button class="btn" @click="setLvl(50)">一键升至 Lv.50 (set_level)</button>
    </view>

    <view class="card">
      <text class="title">🧪 v223 TestSpecificLoginPanel (指定账号凭证登录)</text>
      <input class="input" v-model="specUid" placeholder="输入指定 UID" />
      <input class="input" v-model="specToken" placeholder="输入指定 Token" />
      <button class="btn" @click="saveAndRestart">保存凭证并热重载登录</button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { playerStore } from "../../store/player";
import { sendGmCommand, requestApi } from "../../utils/request";

const specUid = ref("u_muguang_10001");
const specToken = ref("jwt_sim_token_muguang_v223");

async function grantPkg(packageKey: string) {
  const res = await sendGmCommand(playerStore.uid, "add_package", { packageKey });
  uni.showToast({ title: res.message || "发放成功", icon: "none" });
  await playerStore.syncState();
}

async function setLvl(level: number) {
  const res = await sendGmCommand(playerStore.uid, "set_level", { level });
  uni.showToast({ title: res.message || "设置成功", icon: "none" });
  await playerStore.syncState();
}

async function saveAndRestart() {
  const res = await requestApi({
    url: "/api/user/login",
    method: "POST",
    data: {
      action: "specific_login",
      env: "onlineWx",
      uid: specUid.value,
      openId: "wx_openid_specific_223",
      token: specToken.value,
      expiryMinutes: 30,
    },
  });
  if (res.err_code === 0) {
    playerStore.uid = specUid.value;
    await playerStore.syncState();
    uni.showToast({ title: "指定账号登录成功", icon: "success" });
  }
}
</script>

<style scoped>
.container { padding: 24rpx; }
.card { background: #0f172a; padding: 24rpx; border-radius: 16rpx; margin-bottom: 20rpx; border: 1px solid #334155; }
.title { font-size: 28rpx; font-weight: bold; color: #38bdf8; display: block; margin-bottom: 16rpx; }
.btn { margin-bottom: 14rpx; background: #1e293b; color: #f8fafc; font-size: 24rpx; }
.input { border: 1px solid #475569; padding: 12rpx; border-radius: 8rpx; margin-bottom: 14rpx; font-size: 24rpx; }
</style>
