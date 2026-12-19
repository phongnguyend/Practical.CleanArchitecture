<template>
  <h1>Diagnostics</h1>
  <section aria-label="Notification refresh" class="border-top mt-3 pt-3">
    <h2 class="h5">Notification refresh</h2>
    <dl class="row mb-0">
      <dt class="col-sm-4">Last refresh status</dt>
      <dd class="col-sm-8" role="status">{{ refreshStatus.status }}</dd>
      <dt class="col-sm-4">Last refresh started at</dt>
      <dd class="col-sm-8" :title="timestamp(refreshStatus.startedAt)">{{ timeAgo(now, refreshStatus.startedAt, "Not yet") }}</dd>
      <dt class="col-sm-4">Last refresh finished at</dt>
      <dd class="col-sm-8" :title="timestamp(refreshStatus.finishedAt)">{{ timeAgo(now, refreshStatus.finishedAt, "-") }}</dd>
    </dl>
  </section>
  <section aria-label="SignalR" class="border-top mt-3 pt-3">
    <h2 class="h5">SignalR</h2>
    <dl class="row mb-0">
      <dt class="col-sm-4">Connection status</dt>
      <dd class="col-sm-8" role="status">{{ signalRStatus }}</dd>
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
