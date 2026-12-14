<script setup lang="ts">
import { onLaunch } from "@dcloudio/uni-app";
import { useAppStore } from "@/stores/app";

onLaunch(() => {
  // 配置加载失败时使用内置默认值
  useAppStore().loadConfig();
});
</script>
