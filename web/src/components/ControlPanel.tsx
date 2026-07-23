interface ControlPanelProps {
  connected: boolean;
  busy: boolean;
  espHost: string;
  onEspHostChange: (host: string) => void;
  onConnect: () => Promise<void>;
  onClosestFunction: () => Promise<void>;
  onMovableMode: () => Promise<void>;
}

export function ControlPanel({
  connected,
  busy,
  espHost,
  onEspHostChange,
  onConnect,
  onClosestFunction,
  onMovableMode,
}: ControlPanelProps) {
  return (
    <section className="panel">
      <div className="panel-header">
        <span className={`status-dot ${connected ? "online" : "offline"}`} />
        <h2>Connection</h2>
      </div>
      <label className="host-field">
        <span>ESP32 address</span>
        <input
          value={espHost}
          onChange={(event) => onEspHostChange(event.target.value)}
          disabled={connected || busy}
          placeholder="tangigraph.local or 192.168.0.50"
        />
      </label>
      <div className="button-row">
        <button onClick={() => void onConnect()} disabled={busy || connected}>
          {connected ? "Connected" : "Connect"}
        </button>
        <button
          onClick={() => void onClosestFunction()}
          disabled={!connected || busy}
        >
          Closest Function
        </button>
        <button
          onClick={() => void onMovableMode()}
          disabled={!connected || busy}
        >
          Movable Mode
        </button>
      </div>
    </section>
  );
}
