"use client";

import { useEffect } from "react";
import { HubConnectionBuilder, HttpTransportType, LogLevel } from "@microsoft/signalr";
import { toast } from "../Toast/ToastContainer";

export default function Notification() {
  useEffect(() => {
    const connection = new HubConnectionBuilder()
      .withUrl("/hubs/notification", { transport: HttpTransportType.WebSockets })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.None)
      .build();
    let disposed = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let reportedFailure = false;

    const connected = () => {
      if (!disposed) {
        reportedFailure = false;
        toast.success("Connected to NotificationHub");
      }
    };
    const start = async () => {
      if (disposed) {
        return;
      }
      try {
        await connection.start();
        connected();
      } catch {
        if (!disposed) {
          if (!reportedFailure) {
            toast.error("Cannot connect to NotificationHub");
            reportedFailure = true;
          }
          retry = setTimeout(start, 10000);
        }
      }
    };
    connection.on("ReceiveMessage", (message: string) => {
      if (!disposed) {
        toast.info("Received Message from NotificationHub: " + message);
      }
    });
    connection.onreconnected(connected);
    connection.onreconnecting(() => {
      if (!disposed) {
        toast.error("Connection to NotificationHub lost. Reconnecting...");
      }
    });
    connection.onclose(() => {
      if (!disposed) {
        retry = setTimeout(start, 10000);
      }
    });
    void start();
    return () => {
      disposed = true;
      clearTimeout(retry);
      connection.off("ReceiveMessage");
      void connection.stop();
    };
  }, []);

  return null;
}
