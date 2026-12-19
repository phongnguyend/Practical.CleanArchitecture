<template>
  <section class="card">
    <div class="card-body">
      <nav aria-label="Admin sections" class="nav nav-tabs mb-3">
        <router-link to="/admin/playgrounds" class="nav-link" active-class="active" :aria-current="$route.path.startsWith('/admin/playgrounds/') ? 'page' : undefined">
          <ActionIcon action="settings" /> Playgrounds
        </router-link>
        <router-link to="/admin/diagnostics" class="nav-link" active-class="active">
          <ActionIcon action="history" /> Diagnostics
        </router-link>
      </nav>
      <router-view />
    </div>
  </section>
</template>

<script setup lang="ts">
import ActionIcon from "../../components/ActionIcon.vue";

defineOptions({ name: "AppAdminAdmin" });
</script>
