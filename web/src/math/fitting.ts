import {
  clampDisplayValue,
  displayArrayToRawValues,
} from "./normalization";
import type { FitResult, FunctionCoefficients, FunctionKind } from "../types";

const LINEAR_X = [0, 1, 2, 3, 4, 5, 6, 7];
const INVERSE_X = [1, 2, 3, 4, 5, 6, 7, 8];

interface ModelFit {
  kind: FunctionKind;
  coefficients: FunctionCoefficients;
  fittedValues: number[];
  mse: number;
}

interface SimplifiedModel {
  kind: FunctionKind;
  coefficients: FunctionCoefficients;
}

function meanSquaredError(actual: number[], predicted: number[]): number {
  const total = actual.reduce((sum, value, index) => {
    const diff = value - predicted[index];
    return sum + diff * diff;
  }, 0);

  return total / actual.length;
}

function formatNumber(value: number): string {
  return String(Math.round(value));
}

function formatSignedNumber(value: number): string {
  const rounded = Math.round(value);

  if (rounded < 0) {
    return `- ${Math.abs(rounded)}`;
  }

  return `+ ${rounded}`;
}

function roundCoefficients(
  coefficients: FunctionCoefficients,
): FunctionCoefficients {
  return {
    a: Math.round(coefficients.a),
    b: coefficients.b === undefined ? undefined : Math.round(coefficients.b),
    c: coefficients.c === undefined ? undefined : Math.round(coefficients.c),
  };
}

function simplifyModel(
  kind: FunctionKind,
  coefficients: FunctionCoefficients,
): SimplifiedModel {
  const rounded = roundCoefficients(coefficients);

  if (kind === "quadratic" && rounded.a === 0) {
    return {
      kind: "linear",
      coefficients: {
        a: rounded.b ?? 0,
        b: rounded.c ?? 0,
      },
    };
  }

  if (kind === "inverse" && rounded.a === 0) {
    return {
      kind: "linear",
      coefficients: {
        a: 0,
        b: 0,
      },
    };
  }

  return {
    kind,
    coefficients: rounded,
  };
}

function evaluateModel(
  kind: FunctionKind,
  coefficients: FunctionCoefficients,
  valuesLength: number,
): number[] {
  if (kind === "linear") {
    return LINEAR_X.slice(0, valuesLength).map(
      (x) => coefficients.a * x + (coefficients.b ?? 0),
    );
  }

  if (kind === "quadratic") {
    return LINEAR_X.slice(0, valuesLength).map(
      (x) =>
        coefficients.a * x * x + (coefficients.b ?? 0) * x + (coefficients.c ?? 0),
    );
  }

  return INVERSE_X.slice(0, valuesLength).map((x) => coefficients.a / x);
}

function buildEquation(
  kind: FunctionKind,
  coefficients: FunctionCoefficients,
): string {
  if (kind === "linear") {
    return `y = ${formatNumber(coefficients.a)}x ${formatSignedNumber(coefficients.b ?? 0)}`;
  }

  if (kind === "quadratic") {
    return `y = ${formatNumber(coefficients.a)}x^2 ${formatSignedNumber(coefficients.b ?? 0)}x ${formatSignedNumber(coefficients.c ?? 0)}`;
  }

  return `y = ${formatNumber(coefficients.a)} / (x + 1)`;
}

function fitLinear(values: number[]): ModelFit {
  const n = LINEAR_X.length;
  const sumX = LINEAR_X.reduce((sum, x) => sum + x, 0);
  const sumY = values.reduce((sum, y) => sum + y, 0);
  const sumXX = LINEAR_X.reduce((sum, x) => sum + x * x, 0);
  const sumXY = LINEAR_X.reduce((sum, x, index) => sum + x * values[index], 0);

  const denominator = n * sumXX - sumX * sumX;
  const a = denominator === 0 ? 0 : (n * sumXY - sumX * sumY) / denominator;
  const b = (sumY - a * sumX) / n;
  const fittedValues = LINEAR_X.map((x) => a * x + b);

  return {
    kind: "linear",
    coefficients: { a, b },
    fittedValues,
    mse: meanSquaredError(values, fittedValues),
  };
}

function solve3x3(matrix: number[][], vector: number[]): [number, number, number] {
  const augmented = matrix.map((row, rowIndex) => [...row, vector[rowIndex]]);

  for (let pivot = 0; pivot < 3; pivot++) {
    let maxRow = pivot;

    for (let row = pivot + 1; row < 3; row++) {
      if (Math.abs(augmented[row][pivot]) > Math.abs(augmented[maxRow][pivot])) {
        maxRow = row;
      }
    }

    if (maxRow !== pivot) {
      [augmented[pivot], augmented[maxRow]] = [augmented[maxRow], augmented[pivot]];
    }

    const pivotValue = augmented[pivot][pivot];

    if (pivotValue === 0) {
      return [0, 0, 0];
    }

    for (let column = pivot; column < 4; column++) {
      augmented[pivot][column] /= pivotValue;
    }

    for (let row = 0; row < 3; row++) {
      if (row === pivot) {
        continue;
      }

      const factor = augmented[row][pivot];

      for (let column = pivot; column < 4; column++) {
        augmented[row][column] -= factor * augmented[pivot][column];
      }
    }
  }

  return [augmented[0][3], augmented[1][3], augmented[2][3]];
}

function fitQuadratic(values: number[]): ModelFit {
  const powers = LINEAR_X.map((x) => ({
    x,
    x2: x * x,
    x3: x * x * x,
    x4: x * x * x * x,
  }));

  const sumX = powers.reduce((sum, item) => sum + item.x, 0);
  const sumX2 = powers.reduce((sum, item) => sum + item.x2, 0);
  const sumX3 = powers.reduce((sum, item) => sum + item.x3, 0);
  const sumX4 = powers.reduce((sum, item) => sum + item.x4, 0);
  const sumY = values.reduce((sum, y) => sum + y, 0);
  const sumXY = LINEAR_X.reduce((sum, x, index) => sum + x * values[index], 0);
  const sumX2Y = LINEAR_X.reduce(
    (sum, x, index) => sum + x * x * values[index],
    0,
  );

  const [a, b, c] = solve3x3(
    [
      [sumX4, sumX3, sumX2],
      [sumX3, sumX2, sumX],
      [sumX2, sumX, LINEAR_X.length],
    ],
    [sumX2Y, sumXY, sumY],
  );

  const fittedValues = LINEAR_X.map((x) => a * x * x + b * x + c);

  return {
    kind: "quadratic",
    coefficients: { a, b, c },
    fittedValues,
    mse: meanSquaredError(values, fittedValues),
  };
}

function fitInverse(values: number[]): ModelFit {
  const numerator = INVERSE_X.reduce(
    (sum, x, index) => sum + values[index] / x,
    0,
  );
  const denominator = INVERSE_X.reduce((sum, x) => sum + 1 / (x * x), 0);
  const a = denominator === 0 ? 0 : numerator / denominator;
  const fittedValues = INVERSE_X.map((x) => a / x);

  return {
    kind: "inverse",
    coefficients: { a },
    fittedValues,
    mse: meanSquaredError(values, fittedValues),
  };
}

export function fitClosestFunction(values: number[]): FitResult {
  if (values.length !== 8) {
    throw new Error("Expected exactly 8 fader values.");
  }

  const fits = [fitLinear(values), fitQuadratic(values), fitInverse(values)];
  const bestFit = fits.reduce((best, current) =>
    current.mse < best.mse ? current : best,
  );
  const simplified = simplifyModel(bestFit.kind, bestFit.coefficients);
  const simplifiedFittedValues = evaluateModel(
    simplified.kind,
    simplified.coefficients,
    values.length,
  );

  const clampedValues = simplifiedFittedValues.map(clampDisplayValue);
  const rawTargets = displayArrayToRawValues(clampedValues);

  return {
    kind: simplified.kind,
    coefficients: simplified.coefficients,
    equation: buildEquation(simplified.kind, simplified.coefficients),
    mse: meanSquaredError(values, simplifiedFittedValues),
    inputValues: [...values],
    fittedValues: simplifiedFittedValues,
    clampedValues,
    rawTargets,
  };
}
