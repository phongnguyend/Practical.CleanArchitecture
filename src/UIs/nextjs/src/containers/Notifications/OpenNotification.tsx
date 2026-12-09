"use client";

import { useEffect } from "react";
import { isAxiosError } from "axios";
import { useParams, useRouter } from "next/navigation";
import { notificationApi } from "./api";

export default function OpenNotification() {
  const { deliveryId } = useParams<{ deliveryId: string }>();
  const router = useRouter();
  useEffect(() => {
    let active = true;
    async function open() {
      if (deliveryId && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(deliveryId)) {
        try {
          const response = await notificationApi.put(`webpush/deliveries/${deliveryId}/opened`, undefined, { timeout: 5000 });
          if (!response) {
            // The authentication interceptor is redirecting to sign-in.
            return;
          }
        } catch (error) {
          if (isAxiosError(error) && error.response?.status === 401) {
            return;
          }
          // Tracking failure must not prevent opening Notifications.
        }
      }
      if (active) {
        router.replace("/notifications");
      }
    }
    void open();
    return () => {
      active = false;
    };
  }, [deliveryId, router]);
  return <p role="status">Opening notification...</p>;
}
