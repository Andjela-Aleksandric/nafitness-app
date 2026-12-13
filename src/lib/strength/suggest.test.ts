import { describe, expect, it } from "vitest";
import { buildExerciseLog, recentE1RM, suggestSets, suggestWeight, weightFromE1RM } from "./suggest";

const t = (reps_min: number | null, reps_max: number | null, rir: number | null = 2) => ({ reps_min, reps_max, rir, rpe: null });
const session = (date: string, ...sets: [number, number][]) => ({ date, sets: sets.map(([weight_kg, reps]) => ({ weight_kg, reps })) });

describe("suggestWeight", () => {
  it("adds a step when every top set reached the top of the range", () => {
    expect(suggestWeight([session("2026-12-10", [60, 10], [60, 10], [60, 10])], t(8, 10), { increment: 2.5 })).toMatchObject({ weight: 62.5, reason: "up" });
  });
  it("keeps the weight inside the range", () => {
    expect(suggestWeight([session("2026-12-10", [60, 10], [60, 9], [60, 8])], t(8, 10), { increment: 2.5 })).toMatchObject({ weight: 60, reason: "same" });
  });
  it("takes a step off when a set fell clearly short", () => {
    expect(suggestWeight([session("2026-12-10", [60, 8], [60, 6])], t(8, 10), { increment: 2.5 })).toMatchObject({ weight: 57.5, reason: "down" });
  });
  it("uses the estimated 1RM when the rep range changed a lot", () => {
    const s = suggestWeight([session("2026-12-10", [60, 10], [60, 10])], t(4, 6), { increment: 2.5 });
    expect(s?.reason).toBe("e1rm");
    // e1RM 80 → 6 reps + 2 RIR → 80 / (1 + 8/30) ≈ 63.2 → 62.5
    expect(s?.weight).toBe(62.5);
  });
  it("returns null without loaded history", () => {
    expect(suggestWeight(undefined, t(8, 10), { increment: 2.5 })).toBeNull();
    expect(suggestWeight([session("2026-12-10", [0, 12])], t(8, 10), { increment: 2.5 })).toBeNull();
  });
});

describe("suggestSets", () => {
  const log = [session("2026-12-10", [60, 10], [60, 10], [60, 10])];
  it("gives working sets the progression and leaves warm-ups alone", () => {
    const sets = [{ ...t(10, 10), set_type: "warmup" }, { ...t(8, 10), set_type: "working" }, { ...t(8, 10), set_type: "working" }];
    expect(suggestSets(log, sets, { mode: "progression", increment: 2.5 }).map((s) => s?.weight ?? null)).toEqual([null, 62.5, 62.5]);
  });
  it("scales a heavier back-off target through the 1RM", () => {
    const sets = [{ ...t(8, 10), set_type: "working" }, { ...t(5, 5), set_type: "working" }];
    const [a, b] = suggestSets(log, sets, { mode: "progression", increment: 2.5 });
    expect(a?.weight).toBe(62.5);
    expect(b!.weight).toBeGreaterThan(62.5);
  });
  it("supports a percentage of the estimated 1RM and a deload factor", () => {
    const sets = [{ ...t(5, 5), set_type: "working" }];
    expect(suggestSets(log, sets, { mode: "percent", percent: 75, increment: 2.5 })[0]?.weight).toBe(60);
    expect(suggestSets(log, sets, { mode: "percent", percent: 75, increment: 2.5, factor: 0.9 })[0]?.weight).toBe(55);
  });
});

describe("history helpers", () => {
  it("builds a newest-first log of completed working sets", () => {
    const log = buildExerciseLog(
      [{ id: "a", performed_on: "2026-12-01", status: "completed" }, { id: "b", performed_on: "2026-12-08", status: "completed" }, { id: "c", performed_on: "2026-12-09", status: "in_progress" }],
      [
        { session_id: "a", exercise_id: "sq", set_type: "working", reps: 8, weight_kg: 50, is_completed: true, is_skipped: false },
        { session_id: "b", exercise_id: "sq", set_type: "warmup", reps: 8, weight_kg: 20, is_completed: true, is_skipped: false },
        { session_id: "b", exercise_id: "sq", set_type: "working", reps: 8, weight_kg: 55, is_completed: true, is_skipped: false },
        { session_id: "b", exercise_id: "sq", set_type: "working", reps: 8, weight_kg: 55, is_completed: false, is_skipped: false },
        { session_id: "c", exercise_id: "sq", set_type: "working", reps: 8, weight_kg: 90, is_completed: true, is_skipped: false },
      ],
    );
    expect(log.sq).toEqual([session("2026-12-08", [55, 8]), session("2026-12-01", [50, 8])]);
    expect(recentE1RM(log.sq)).toBe(69.7);
    expect(weightFromE1RM(100, t(5, 5, 0), 2.5)).toBe(85);
  });
});
