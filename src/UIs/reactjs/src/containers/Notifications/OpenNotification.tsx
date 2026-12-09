"use client";

import { useEffect } from "react";
import { isAxiosError } from "axios";
import { useNavigate, useParams } from "react-router-dom";
import { notificationApi } from "./api";

export default function OpenNotification() {
  const { deliveryId } = useParams();
  const navigate = useNavigate();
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
        navigate("/notifications", { replace: true });
      }
    }
    void open();
    return () => {
      active = false;
    };
  }, [deliveryId, navigate]);
  return <p role="status">Opening notification...</p>;
}
