import { useRef, useState } from "react";
import { ControlPanel } from "./components/ControlPanel";
import { FaderValues } from "./components/FaderValues";
import { FunctionSummary } from "./components/FunctionSummary";
import { fitClosestFunction } from "./math/fitting";
import { rawArrayToDisplayValues } from "./math/normalization";
import { WebSocketClient } from "./network/webSocketClient";
import type { FitResult } from "./types";

const EMPTY_VALUES = Array.from({ length: 8 }, () => 0);

export default function App() {
  const webSocketClientRef = useRef<WebSocketClient>(new WebSocketClient());
  const [espHost, setEspHost] = useState("tangigraph.local");
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [readRawValues, setReadRawValues] = useState<number[]>(EMPTY_VALUES);
  const [readDisplayValues, setReadDisplayValues] = useState<number[]>(EMPTY_VALUES);
  const [targetRawValues, setTargetRawValues] = useState<number[]>(EMPTY_VALUES);
  const [targetDisplayValues, setTargetDisplayValues] = useState<number[]>(EMPTY_VALUES);
  const [fitResult, setFitResult] = useState<FitResult | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [modeText, setModeText] = useState("disconnected");

  async function handleConnect(): Promise<void> {
    setBusy(true);
    setErrorText(null);

    try {
      await webSocketClientRef.current.connect(espHost);
      setConnected(true);
      setModeText("connected");
    } catch (error) {
      setErrorText(
        error instanceof Error ? error.message : "Failed to connect to ESP32.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleClosestFunction(): Promise<void> {
    setBusy(true);
    setErrorText(null);

    try {
      const nextRawValues = await webSocketClientRef.current.readCurrentValues();
      const nextDisplayValues = rawArrayToDisplayValues(nextRawValues);
      const nextFitResult = fitClosestFunction(nextDisplayValues);

      setReadRawValues(nextRawValues);
      setReadDisplayValues(nextDisplayValues);
      setFitResult(nextFitResult);

      await webSocketClientRef.current.sendMove(nextFitResult.rawTargets);
      setTargetRawValues(nextFitResult.rawTargets);
      setTargetDisplayValues(nextFitResult.clampedValues);
      setModeText("m1 locked");
    } catch (error) {
      setErrorText(
        error instanceof Error ? error.message : "Failed to process closest function.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleMovableMode(): Promise<void> {
    setBusy(true);
    setErrorText(null);

    try {
      await webSocketClientRef.current.sendMovableMode();
      setModeText("m2 movable");
    } catch (error) {
      setErrorText(
        error instanceof Error ? error.message : "Failed to switch movable mode.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="app-shell">
      <section className="hero">
        <p className="eyebrow">TangiGraph</p>
        <h1>Flying fader graph to function</h1>
        <p className="hero-copy">
          Read 8 physical fader positions, approximate the closest function, and
          send the fitted curve back to the hardware.
        </p>
      </section>

      <ControlPanel
        connected={connected}
        busy={busy}
        espHost={espHost}
        onEspHostChange={setEspHost}
        onConnect={handleConnect}
        onClosestFunction={handleClosestFunction}
        onMovableMode={handleMovableMode}
      />

      <FunctionSummary
        fitResult={fitResult}
        errorText={errorText}
        modeText={modeText}
      />
      <FaderValues
        title="Target Fader Values"
        values={fitResult ? targetDisplayValues : readDisplayValues}
      />
      <FaderValues title="Read Fader Values" values={readDisplayValues} />

      <section className="panel secondary">
        <div className="panel-header">
          <h2>Target Raw Values</h2>
        </div>
        <p className="raw-values">
          {fitResult ? targetRawValues.join(", ") : EMPTY_VALUES.join(", ")}
        </p>
      </section>

      <section className="panel secondary">
        <div className="panel-header">
          <h2>Read Raw Values</h2>
        </div>
        <p className="raw-values">{readRawValues.join(", ")}</p>
      </section>
    </main>
  );
}
