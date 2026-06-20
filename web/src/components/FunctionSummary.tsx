import type { FitResult } from "../types";

interface FunctionSummaryProps {
  fitResult: FitResult | null;
  errorText: string | null;
  modeText: string;
}

function formatMse(value: number | null): string {
  if (value === null) {
    return "-";
  }

  return value.toFixed(4);
}

export function FunctionSummary({
  fitResult,
  errorText,
  modeText,
}: FunctionSummaryProps) {
  return (
    <section className="panel">
      <div className="panel-header">
        <h2>Fit Summary</h2>
      </div>
      <div className="summary-stack">
        <p className="summary-equation">{fitResult?.equation ?? "-"}</p>
        <p className="summary-meta">
          <span>mode: {modeText}</span>
          <span>function: {fitResult?.kind ?? "-"}</span>
          <span>mse: {formatMse(fitResult?.mse ?? null)}</span>
          <span>status: {errorText ?? "ready"}</span>
        </p>
      </div>
    </section>
  );
}
