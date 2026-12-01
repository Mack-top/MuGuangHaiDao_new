<script>
import { GameModules } from "./store/gameModules.js";

export default {
  onLaunch() {
    console.log("[MuGuangHaiDao v223] App Launch - wx40672c6f884bb771");
    GameModules.init();
  },
  onShow() {
    console.log("[MuGuangHaiDao v223] App Show");
  },
  onHide() {
    console.log("[MuGuangHaiDao v223] App Hide");
  }
};
</script>

<style>
page {
  background-color: #0b1120;
  color: #f8fafc;
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
}
.card {
  background: #1e293b;
  border: 1px solid #334155;
  border-radius: 16rpx;
  padding: 24rpx;
  margin-bottom: 20rpx;
}
.btn-primary {
  background: linear-gradient(135deg, #f59e0b, #d97706);
  color: #0f172a;
  font-weight: 700;
  border-radius: 12rpx;
  padding: 14rpx 24rpx;
}
</style>
