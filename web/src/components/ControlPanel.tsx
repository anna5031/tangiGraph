interface ControlPanelProps {
  connected: boolean;
  busy: boolean;
  onConnect: () => Promise<void>;
  onClosestFunction: () => Promise<void>;
  onMovableMode: () => Promise<void>;
}

export function ControlPanel({
  connected,
  busy,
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
