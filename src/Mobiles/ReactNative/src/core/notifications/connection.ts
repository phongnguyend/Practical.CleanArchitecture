import { HubConnectionBuilder, LogLevel } from "@microsoft/signalr";
import { accessToken } from "../auth/session";
import { config } from "../config/environment";

export function notifications(
  onMessage: (message: string) => void,
  onStatus: (status: string) => void = () => {},
) {
  const connection = new HubConnectionBuilder()
    .withUrl(config.hub, { accessTokenFactory: accessToken })
    .withAutomaticReconnect()
    .configureLogging(LogLevel.Error)
    .build();
  connection.on("ReceiveMessage", (value) =>
    onMessage(typeof value === "string" ? value : JSON.stringify(value)),
  );
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const updateStatus = () => {
    if (!stopped) {
      onStatus(connection.state);
    }
  };
  const retry = () => {
    if (!stopped) {
      updateStatus();
      timer = setTimeout(start, 10000);
    }
  };
  function start() {
    onStatus("Connecting");
    void connection.start().then(updateStatus, retry);
  }
  connection.onclose(retry);
  connection.onreconnecting(updateStatus);
  connection.onreconnected(updateStatus);
  start();
  return () => {
    stopped = true;
    clearTimeout(timer);
    void connection.stop();
  };
}
