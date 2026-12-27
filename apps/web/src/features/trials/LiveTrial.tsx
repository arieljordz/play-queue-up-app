import { useEffect, useRef, useState } from "react";
import type { ServerHello, TrialPing } from "@pqu/shared";
import { trialSocket as socket } from "../../live/socket";
import Button from "../../ui/Button";
import TrialLog from "./TrialLog";
import { useLog } from "./useLog";

/** Do two devices reach each other through the deployed service, also after a restart? */
export default function LiveTrial() {
  const [deviceId] = useState(() => Math.random().toString(36).slice(2, 6).padEnd(4, "0"));
  const [connected, setConnected] = useState(false);
  const [devices, setDevices] = useState(0);
  const seq = useRef(0);
  const { lines, log } = useLog();

  useEffect(() => {
    let instance = "";
    const onHello = (hello: ServerHello) => {
      setConnected(true);
      const restarted = instance !== "" && instance !== hello.instanceId;
      instance = hello.instanceId;
      const transport = socket.io.engine.transport.name;
      log(`Connected to server ${instance} by ${transport}${restarted ? " (it restarted)" : ""}`);
    };
    const onDisconnect = (reason: string) => {
      setConnected(false);
      log(`Disconnected: ${reason}`);
    };
    const onPing = (ping: TrialPing) => log(`Received ping ${ping.seq} from ${ping.deviceId}`);

    socket.on("server:hello", onHello);
    socket.on("disconnect", onDisconnect);
    socket.on("trial:devices", setDevices);
    socket.on("trial:ping", onPing);
    socket.connect();
    return () => {
      socket.off("server:hello", onHello);
      socket.off("disconnect", onDisconnect);
      socket.off("trial:devices", setDevices);
      socket.off("trial:ping", onPing);
      socket.disconnect();
    };
  }, [log]);

  const send = async () => {
    const ping = { deviceId, seq: ++seq.current };
    const started = performance.now();
    try {
      const { ok } = await socket.timeout(5000).emitWithAck("trial:ping", ping);
      const ms = Math.round(performance.now() - started);
      log(ok ? `Sent ping ${ping.seq}, answered in ${ms} ms` : `Ping ${ping.seq} was refused`);
    } catch {
      log(`Ping ${ping.seq} got no answer`);
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Trial 1: live connection</h2>
      <ol className="list-decimal space-y-1 pl-5">
        <li>Open this page on two devices.</li>
        <li>Send a ping from each. It should appear in the other one&apos;s log.</li>
        <li>Restart the service on Render. Both should reconnect without a reload.</li>
        <li>Send a ping from each again.</li>
      </ol>
      <p role="status">
        This device is <strong>{deviceId}</strong>.{" "}
        {connected ? `Connected. Devices here: ${devices}.` : "Not connected, trying…"}
      </p>
      <Button onClick={send} disabled={!connected}>
        Send a ping
      </Button>
      <TrialLog lines={lines} />
    </div>
  );
}
