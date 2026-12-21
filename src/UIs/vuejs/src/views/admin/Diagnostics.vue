<template>
  <h1 class="diagnostics-title">Diagnostics</h1>
  <section aria-label="Notification refresh" class="diagnostic-section">
    <h2 class="h5">Notification refresh</h2>
    <dl>
      <dt>Last refresh status</dt>
      <dd :data-status="refreshStatus.status" role="status">{{ refreshStatus.status }}</dd>
      <dt>Last refresh started</dt>
      <dd :title="timestamp(refreshStatus.startedAt)">{{ timeAgo(now, refreshStatus.startedAt, "Not yet") }}</dd>
      <dt>Last refresh finished</dt>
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
  <section aria-label="Authentication" class="diagnostic-section">
    <h2 class="h5">Authentication</h2>
    <dl>
      <dt>Access token issued</dt>
      <dd :title="timestamp(tokens.access.issuedAt)">{{ timeAgo(now, tokens.access.issuedAt, "Unknown") }}</dd>
      <dt>Access token expires</dt>
      <dd :title="timestamp(tokens.access.expiresAt)">{{ timeAgo(now, tokens.access.expiresAt, "Unknown") }}</dd>
      <dt>Refresh token status</dt>
      <dd>{{ tokens.refresh ? "Available" : "Not issued" }}</dd>
      <template v-if="tokens.refresh">
        <dt>Refresh token issued</dt>
        <dd :title="timestamp(tokens.refresh.issuedAt)">{{ timeAgo(now, tokens.refresh.issuedAt, "Unknown") }}</dd>
        <dt>Refresh token expires</dt>
        <dd :title="timestamp(tokens.refresh.expiresAt)">{{ timeAgo(now, tokens.refresh.expiresAt, "Unknown") }}</dd>
      </template>
    </dl>
    <button type="button" class="btn btn-primary" @click="auth.login('/admin/diagnostics', true)">Reauthenticate</button>
  </section>
</template>

<script setup lang="ts">
import auth from "../../auth/authService";
import { onMounted, onUnmounted, ref } from "vue";
import { refreshStatus, signalRStatus, timeAgo, timestamp } from "../../notificationRefresh";

defineOptions({ name: "AdminDiagnostics" });
const now = ref(Date.now());
const tokens = ref(auth.getTokenTimes());
let timer: number;
onMounted(() => {
  timer = window.setInterval(() => {
    now.value = Date.now();
    tokens.value = auth.getTokenTimes();
  }, 1000);
});
onUnmounted(() => clearInterval(timer));
</script>
