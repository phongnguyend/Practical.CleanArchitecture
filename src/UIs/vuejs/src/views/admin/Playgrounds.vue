<template>
  <nav aria-label="Playground sections" class="nav nav-tabs mb-3">
    <router-link to="/admin/playgrounds/notification" class="nav-link active" aria-current="page">
      <ActionIcon action="notification" /> Notifications
    </router-link>
  </nav>
  <router-view />
</template>

<script setup lang="ts">
import ActionIcon from "../../components/ActionIcon.vue";

defineOptions({ name: "AppAdminPlaygrounds" });
</script>
