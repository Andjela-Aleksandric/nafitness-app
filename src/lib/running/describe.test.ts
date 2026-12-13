import { describe, expect, it } from "vitest";
import { formatEffort, formatPaceRange, formatTarget, workoutProfile } from "./describe";

const seg = (p: object) => ({ id: "x", position: 0, segment_type: "main" as const, repeat_count: 1, duration_s: null, distance_m: null, pace_min_s_km: null, pace_max_s_km: null, hr_min: null, hr_max: null, power_min: null, power_max: null, recovery_s: null, instructions: null, ...p });

describe("running segment text", () => {
  it("formats targets, effort and pace", () => {
    expect(formatTarget({ duration_s: 600, distance_m: null })).toBe("10 min");
    expect(formatTarget({ duration_s: null, distance_m: 400 })).toBe("400 m");
    expect(formatTarget({ duration_s: null, distance_m: 5000 })).toBe("5 km");
    expect(formatEffort({ rpe_min: 3, rpe_max: 4 })).toBe("3–4/10");
    expect(formatEffort({ rpe_min: 6, rpe_max: null })).toBe("6/10");
    expect(formatEffort({ rpe_min: null, rpe_max: null })).toBe("");
    expect(formatPaceRange({ pace_min_s_km: 330, pace_max_s_km: 360 })).toBe("5:30–6:00 min/km");
  });
  it("expands intervals with recovery for the profile", () => {
    const p = workoutProfile([
      seg({ segment_type: "warmup", duration_s: 600, rpe_min: 3, rpe_max: 4 }),
      seg({ segment_type: "interval", distance_m: 400, repeat_count: 3, recovery_s: 90, pace_min_s_km: 300 }),
    ]);
    expect(p.map((b) => b.type)).toEqual(["warmup", "interval", "recovery", "interval", "recovery", "interval"]);
    expect(p[0].effort).toBe(4);
    expect(p[1].seconds).toBe(120);
  });
});
