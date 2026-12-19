<template>
  <nav aria-label="Playground channels" class="nav nav-tabs mb-3 flex-wrap">
    <router-link
      v-for="tab in channels"
      :key="tab.value"
      :to="'/admin/playgrounds/notification/' + tab.path"
      class="nav-link"
      active-class="active"
    >
      <ActionIcon action="notification" /> {{ tab.label }}
    </router-link>
  </nav>
  <NotificationPlayground :key="channel" :channel="channel" />
</template>

<script setup lang="ts">
import ActionIcon from "../../components/ActionIcon.vue";
import NotificationPlayground from "./NotificationPlayground.vue";

defineProps<{ channel: string }>();
const channels = [
  { value: "webpush", path: "web-push", label: "Web Push" },
  { value: "mobilepush", path: "mobile-push", label: "Mobile Push" },
  { value: "inapp", path: "in-app", label: "In-App" },
  { value: "email", path: "email", label: "Email" },
  { value: "sms", path: "sms", label: "SMS" },
];
</script>
