"use client";

import { setNotificationStatus } from "../../containers/Notifications/refreshStatus";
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
        setNotificationStatus(connection.state);
        reportedFailure = false;
        toast.success("Connected to NotificationHub");
      }
    };
    const start = async () => {
      if (disposed) {
        return;
      }
      try {
        setNotificationStatus("Connecting");
        await connection.start();
        connected();
      } catch {
        if (!disposed) {
          setNotificationStatus(connection.state);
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
        setNotificationStatus(connection.state);
        toast.error("Connection to NotificationHub lost. Reconnecting...");
      }
    });
    connection.onclose(() => {
      if (!disposed) {
        setNotificationStatus(connection.state);
        retry = setTimeout(start, 10000);
      }
    });
    void start();
    return () => {
      disposed = true;
      setNotificationStatus("Disconnected");
      clearTimeout(retry);
      connection.off("ReceiveMessage");
      void connection.stop();
    };
  }, []);

  return null;
}
