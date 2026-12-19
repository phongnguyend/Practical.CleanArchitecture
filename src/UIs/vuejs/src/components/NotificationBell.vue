<template>
  <router-link to="/notifications" class="header-icon-button position-relative" aria-label="Notifications" :title="`${count} unread notifications`">
    <ActionIcon action="notification" icon-only />
    <span v-if="count > 0" class="badge rounded-pill bg-danger" :aria-label="`${count} unread notifications`">{{ count > 99 ? '99+' : count }}</span>
  </router-link>
</template>
<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { recordRefresh, resetRefreshStatus } from "../notificationRefresh";
import { notificationApi } from "../notifications";
import ActionIcon from "./ActionIcon.vue";
const unreadCountIntervalMs = 30_000;

const count = ref(0);
let active = true;
let timer: ReturnType<typeof setInterval>;
let current: AbortController | undefined;
async function refreshCount(fromTimer = false) {
  if (!active || (fromTimer && current)) {
    return;
  }
  current?.abort();
  const request = new AbortController();
  current = request;
  recordRefresh("Refreshing");
  try {
    const { data } = await notificationApi.get<{ unreadCount: number }>("unread-count", { signal: request.signal });
    if (!request.signal.aborted) {
      count.value = data.unreadCount;
      recordRefresh("Refreshed");
    }
  } catch {
    if (!request.signal.aborted) {
      recordRefresh("Failed");
    }
  } finally {
    if (current === request) {
      current = undefined;
    }
  }
}
const refresh = () => void refreshCount();
onMounted(() => {
  refresh();
  timer = setInterval(() => void refreshCount(true), unreadCountIntervalMs);
  window.addEventListener("notifications-changed", refresh);
  window.addEventListener("focus", refresh);
});
onUnmounted(() => {
  active = false;
  resetRefreshStatus();
  current?.abort();
  clearInterval(timer);
  window.removeEventListener("notifications-changed", refresh);
  window.removeEventListener("focus", refresh);
});
</script>
<style scoped>
.badge { position: absolute; top: 3px; inset-inline-end: 3px; font-size: 10px; line-height: 12px; padding: 0 4px; }
</style>
