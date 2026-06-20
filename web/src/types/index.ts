export type FunctionKind = "linear" | "quadratic" | "inverse";

export interface FunctionCoefficients {
  a: number;
  b?: number;
  c?: number;
}

export interface FitResult {
  kind: FunctionKind;
  coefficients: FunctionCoefficients;
  equation: string;
  mse: number;
  inputValues: number[];
  fittedValues: number[];
  clampedValues: number[];
  rawTargets: number[];
}

export interface FaderState {
  rawValues: number[];
  roundedValues: number[];
}

export interface SerialValueMessage {
  type: "values";
  values: number[];
}

export interface SerialStatusMessage {
  type: "status";
  status: string;
}

export interface SerialErrorMessage {
  type: "error";
  error: string;
}

export type SerialMessage =
  | SerialValueMessage
  | SerialStatusMessage
  | SerialErrorMessage;
