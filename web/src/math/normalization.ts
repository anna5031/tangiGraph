const RAW_MIN = 0;
const RAW_MAX = 1023;
const DISPLAY_MIN = 0;
const DISPLAY_MAX = 200;

export function clampRaw(value: number): number {
  return Math.min(RAW_MAX, Math.max(RAW_MIN, value));
}

export function clampDisplayValue(value: number): number {
  return Math.min(DISPLAY_MAX, Math.max(DISPLAY_MIN, value));
}

export function rawToDisplayValue(raw: number): number {
  const normalized = clampRaw(raw) / RAW_MAX;
  return clampDisplayValue(normalized * DISPLAY_MAX);
}

export function displayToRawValue(value: number): number {
  const clamped = clampDisplayValue(value);
  return Math.round((clamped / DISPLAY_MAX) * RAW_MAX);
}

export function rawArrayToDisplayValues(rawValues: number[]): number[] {
  return rawValues.map(rawToDisplayValue);
}

export function displayArrayToRawValues(values: number[]): number[] {
  return values.map(displayToRawValue);
}
