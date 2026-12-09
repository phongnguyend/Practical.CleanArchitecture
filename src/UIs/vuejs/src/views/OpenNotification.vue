<template><p role="status">Opening notification...</p></template>
<script setup lang="ts">
import { onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { isAxiosError } from "axios";
import { notificationApi } from "../notifications";
const route = useRoute();
const router = useRouter();
onMounted(async () => {
  const id = route.params.deliveryId;
  if (typeof id === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
    try {
      const response = await notificationApi.put(`webpush/deliveries/${id}/opened`, undefined, { timeout: 5000 });
      if (!response) {
        return;
      }
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 401) {
        return;
      }
      // Tracking failure must not prevent opening Notifications.
    }
  }
  await router.replace("/notifications");
});
</script>
