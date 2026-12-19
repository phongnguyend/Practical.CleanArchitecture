<template>
  <nav aria-label="Playground sections" class="nav nav-tabs mb-3">
    <router-link
      to="/admin/playgrounds/notification"
      class="nav-link"
      :class="{ active: notificationsActive }"
      :aria-current="notificationsActive ? 'page' : undefined"
    >
      <ActionIcon action="notification" /> Notifications
    </router-link>
    <router-link to="/admin/playgrounds/media" class="nav-link" active-class="active">
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="5" width="13" height="14" rx="2"/><path d="M15 10l7-4v12l-7-4"/></svg> Media
    </router-link>
    <router-link to="/admin/playgrounds/location" class="nav-link" active-class="active">
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg> Location
    </router-link>
  </nav>
  <router-view />
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import ActionIcon from "../../components/ActionIcon.vue";

defineOptions({ name: "AppAdminPlaygrounds" });

const route = useRoute();
const notificationsActive = computed(() => route.path.startsWith("/admin/playgrounds/notification/"));
</script>
