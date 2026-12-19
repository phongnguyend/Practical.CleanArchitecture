<template>
  <h1 class="diagnostics-title">Diagnostics</h1>
  <section aria-label="Notification refresh" class="diagnostic-section">
    <h2 class="h5">Notification refresh</h2>
    <dl>
      <dt>Last refresh status</dt>
      <dd :data-status="refreshStatus.status" role="status">{{ refreshStatus.status }}</dd>
      <dt>Last refresh started at</dt>
      <dd :title="timestamp(refreshStatus.startedAt)">{{ timeAgo(now, refreshStatus.startedAt, "Not yet") }}</dd>
      <dt>Last refresh finished at</dt>
      <dd :title="timestamp(refreshStatus.finishedAt)">{{ timeAgo(now, refreshStatus.finishedAt, "-") }}</dd>
    </dl>
  </section>
  <section aria-label="SignalR" class="diagnostic-section">
    <h2 class="h5">SignalR</h2>
    <dl>
      <dt>Connection status</dt>
      <dd :data-status="signalRStatus" role="status">{{ signalRStatus }}</dd>
    </dl>
  </section>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { refreshStatus, signalRStatus, timeAgo, timestamp } from "../../notificationRefresh";

defineOptions({ name: "AdminDiagnostics" });
const now = ref(Date.now());
let timer: number;
onMounted(() => {
  timer = window.setInterval(() => {
    now.value = Date.now();
  }, 1000);
});
onUnmounted(() => clearInterval(timer));
</script>
