<script setup lang="ts">
import { onLaunch, onShow, onHide } from "@dcloudio/uni-app";

onLaunch(() => {
  console.log("[MuGuangHaiDao UniApp] App Launch (v223)");
});

onShow(() => {
  console.log("[MuGuangHaiDao UniApp] App Show — RiskControlManager.enterForeground()");
});

onHide(() => {
  console.log("[MuGuangHaiDao UniApp] App Hide — RiskControlManager.enterBackground()");
});
</script>

<style>
page {
  background-color: #020617;
  color: #f1f5f9;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}
</style>
