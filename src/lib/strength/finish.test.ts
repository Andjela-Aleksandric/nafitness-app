import { describe, expect, it } from "vitest";
import { finishMessage, streakWeeks } from "./finish";

const ctx = { name: "Jelena", weekPlanned: 3, weekDoneBefore: 1, streakWeeks: 3, race: null };
const res = { prs: [], volume: 3000, prevVolume: 3000, top: { name: "Čučanj", weight: 60, reps: 5 }, hour: 12, date: "2026-12-13" };

describe("end of workout message", () => {
  it("celebrates a record first", () => {
    const m = finishMessage(ctx, { ...res, prs: ["Čučanj"] });
    expect(m.message).toContain("Jelena, Čučanj je danas jači");
  });
  it("closes the week", () => {
    const m = finishMessage({ ...ctx, weekDoneBefore: 2 }, res);
    expect(m.message).toContain("3/3");
    expect(m.goals[0]).toBe("Nedeljni cilj ispunjen: 3/3");
  });
  it("gives next steps", () => {
    const m = finishMessage(ctx, res);
    expect(m.goals).toEqual([
      "Još 1 trening do nedeljnog cilja (2/3)",
      "Sledeća stepenica: Čučanj 62,5 kg × 5",
      "4 nedelje zaredom sa treningom. Ne prekidaj niz.",
    ]);
  });
  it("never mentions age or food", () => {
    for (const hour of [6, 12, 21]) for (const prevVolume of [0, 2000, 4000]) {
      const m = finishMessage(ctx, { ...res, hour, prevVolume });
      expect(`${m.title} ${m.message}`).not.toMatch(/godin|protein|kalorij/i);
    }
  });
});

describe("streak", () => {
  it("counts full weeks before the current one", () => {
    expect(streakWeeks(["2026-11-23", "2026-11-30", "2026-12-07"], "2026-12-14")).toBe(3);
    expect(streakWeeks(["2026-11-23", "2026-12-07"], "2026-12-14")).toBe(1);
    expect(streakWeeks([], "2026-12-14")).toBe(0);
  });
});
