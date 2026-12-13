import { describe, expect, it } from "vitest";
import { currentRace, predictRaceTime, racePhase, raceStatus } from "./race";
import { computeQuarter, quarterBounds } from "./quarter";

describe("goal race", () => {
  it("names the phase from the days left", () => {
    expect(racePhase(120)).toBe("base");
    expect(racePhase(60)).toBe("build");
    expect(racePhase(21)).toBe("specific");
    expect(racePhase(7)).toBe("taper");
    expect(racePhase(0)).toBe("raceDay");
    expect(racePhase(-3)).toBe("recovery");
    expect(racePhase(-20)).toBe("done");
  });

  it("counts down and tracks the road travelled", () => {
    const s = raceStatus({ race_on: "2027-04-18", created_at: "2026-12-13T10:00:00Z" }, "2027-02-14");
    expect(s.daysLeft).toBe(63);
    expect(s.weeksLeft).toBe(9);
    expect(s.phase).toBe("build");
    expect(s.progress).toBeGreaterThan(0.4);
    expect(s.progress).toBeLessThan(0.6);
  });

  it("picks the nearest race ahead, then the one just run", () => {
    const races = [{ race_on: "2027-05-01" }, { race_on: "2027-03-01" }, { race_on: "2026-12-10" }];
    expect(currentRace(races, "2026-12-13")?.race_on).toBe("2027-03-01");
    expect(currentRace([{ race_on: "2026-12-10" }], "2026-12-13")?.race_on).toBe("2026-12-10");
    expect(currentRace([{ race_on: "2026-11-01" }], "2026-12-13")).toBeNull();
  });

  it("predicts a half marathon from a recent 10 km with Riegel", () => {
    const runs = [
      { performed_on: "2026-12-01", distance_m: 10000, duration_s: 3300 }, // 55:00
      { performed_on: "2026-12-05", distance_m: 2000, duration_s: 600 }, // too short to scale
      { performed_on: "2026-08-01", distance_m: 10000, duration_s: 3000 }, // too old
    ];
    const p = predictRaceTime(runs, 21097, "2026-12-13");
    expect(p?.from.performed_on).toBe("2026-12-01");
    expect(p!.seconds).toBeGreaterThan(7200); // ~2:01
    expect(p!.seconds).toBeLessThan(7350);
    expect(predictRaceTime(runs, 0, "2026-12-13")).toBeNull();
  });
});

describe("quarterly report", () => {
  it("cuts 91-day quarters from the start date", () => {
    expect(quarterBounds("2026-06-01", "2026-12-13")).toEqual({ index: 2, current: 2, start: "2026-11-30", end: "2027-02-28" });
    expect(quarterBounds("2026-06-01", "2026-12-13", 0)).toMatchObject({ index: 0, start: "2026-06-01", end: "2026-08-30" });
    expect(quarterBounds("2026-06-01", "2026-12-13", 9).index).toBe(2);
    expect(quarterBounds("2027-01-01", "2026-12-13").index).toBe(0);
  });

  it("adds up a closed quarter", () => {
    const r = computeQuarter({
      start: "2026-06-01", end: "2026-08-30", today: "2026-12-13",
      sessions: [{ performed_on: "2026-06-02" }, { performed_on: "2026-06-09" }, { performed_on: "2026-08-25" }, { performed_on: "2026-09-02" }],
      sets: [
        { performed_on: "2026-06-02", exercise_id: "sq", reps: 10, weight_kg: 50, set_type: "working", is_completed: true },
        { performed_on: "2026-06-09", exercise_id: "sq", reps: 10, weight_kg: 55, set_type: "working", is_completed: true },
        { performed_on: "2026-08-25", exercise_id: "sq", reps: 10, weight_kg: 60, set_type: "working", is_completed: true },
        { performed_on: "2026-08-25", exercise_id: "sq", reps: 10, weight_kg: 90, set_type: "warmup", is_completed: true },
      ],
      runs: [{ performed_on: "2026-06-16", distance_m: 5000, duration_s: 1800 }],
      checkinsSent: 10, foodDays: 30,
      measurements: [{ measured_on: "2026-06-01", weight_kg: 70, waist_cm: 80 }, { measured_on: "2026-08-20", weight_kg: 69, waist_cm: 77 }],
    });
    expect(r.closed).toBe(true);
    expect(r.weeks).toBe(13);
    expect(r.strengthSessions).toBe(3);
    expect(r.activeWeeks).toBe(4);
    expect(r.zeroWeeks).toBe(9);
    expect(r.bestStreak).toBe(3);
    expect(r.km).toBe(5);
    expect(r.gains[0]).toMatchObject({ exercise_id: "sq", pct: 20 });
    expect(r.waist).toEqual({ from: 80, to: 77 });
    expect(r.checkinsExpected).toBe(13);
  });

  it("does not count the week in progress as missed", () => {
    const r = computeQuarter({
      start: "2026-12-01", end: "2027-03-01", today: "2026-12-10",
      sessions: [{ performed_on: "2026-12-02" }], sets: [], runs: [], checkinsSent: 1, foodDays: 0, measurements: [],
    });
    expect(r.weeks).toBe(2);
    expect(r.zeroWeeks).toBe(0);
    expect(r.consistency).toBe(1);
  });
});
