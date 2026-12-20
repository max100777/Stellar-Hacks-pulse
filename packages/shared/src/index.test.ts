import { describe, expect, it } from "vitest";
import { calculateBrierScore } from "./index.js";

describe("calculateBrierScore", () => {
  it("returns 0 for empty forecasts", () => {
    expect(calculateBrierScore([])).toBe(0);
  });

  it("computes exact Brier score for known predictions", () => {
    const score = calculateBrierScore([
      { predictedProbability: 0.8, actualOutcome: 1 },
      { predictedProbability: 0.2, actualOutcome: 0 },
    ]);
    expect(score).toBeCloseTo(0.04, 8);
  });

  it("throws on out-of-range probability", () => {
    expect(() =>
      calculateBrierScore([{ predictedProbability: 1.2, actualOutcome: 1 }]),
    ).toThrow(RangeError);
  });
});
