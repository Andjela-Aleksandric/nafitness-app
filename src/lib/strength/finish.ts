import { plural } from "@/lib/i18n/goals";
import { formatNumber } from "@/lib/utils/format";

/** What the app knows about her week when a workout ends. */
export interface FinishContext {
  name: string;
  /** Workouts planned this program week, and completed before this one. */
  weekPlanned: number; weekDoneBefore: number;
  /** Consecutive weeks with at least one workout, not counting the current week. */
  streakWeeks: number;
  race: { name: string; daysLeft: number } | null;
}

export interface FinishResult {
  prs: string[]; volume: number; prevVolume: number;
  /** Best working set of the workout's heaviest lift, for the next step. */
  top: { name: string; weight: number; reps: number } | null;
  hour: number; date: string;
}

const pick = <T,>(list: readonly T[], seed: string): T => {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return list[h % list.length];
};

/** The closing message in Natalija & Anđela's voice, plus up to three small goals. Never about age, food or injuries. */
export function finishMessage(ctx: FinishContext, r: FinishResult): { title: string; message: string; goals: string[] } {
  const name = ctx.name ? `${ctx.name}, ` : "";
  const done = ctx.weekDoneBefore + 1;
  const weekClosed = ctx.weekPlanned > 0 && done === ctx.weekPlanned;
  const diff = r.prevVolume > 0 ? Math.round(((r.volume - r.prevVolume) / r.prevVolume) * 100) : null;

  let title: string, message: string;
  if (r.prs.length) {
    title = pick(["Novi rekord. Ovo ide u godišnji izveštaj.", "Rekord! Akcionari aplaudiraju.", "Lični rekord, a nije ni kraj kvartala."], r.date);
    message = `${name}${r.prs.length === 1 ? `${r.prs[0]} je danas jači nego ikad.` : `${r.prs.length} ${plural(r.prs.length, "rekord", "rekorda", "rekorda")} u jednom treningu.`} Telo je primetilo da ozbiljno misliš.`;
  } else if (weekClosed) {
    title = pick(["Nedelja je zatvorena.", "Sve iz plana, odrađeno.", "Plan ispunjen, bez kašnjenja."], r.date);
    message = `${name}${done}/${ctx.weekPlanned} treninga ove nedelje. Ostatak nedelje je tvoj, a to se zove dobra organizacija.`;
  } else if (diff != null && diff >= 5) {
    title = pick(["Kamata na kamatu radi.", "Rast. Polako, ali sigurno.", "Više nego prošli put."], r.date);
    message = `${name}obim je ${diff}% veći nego prošli put. Bez drame, samo napredak.`;
  } else if (r.hour >= 20) {
    title = "Trening posle radnog dana.";
    message = `${name}ni mejlovi u spamu nisu ovako uporni. Sad tuš, večera i san, to je deo plana.`;
  } else if (r.hour < 8) {
    title = "Trening pre prvog sastanka.";
    message = `${name}dan je već uspešan, šta god da kaže kalendar.`;
  } else if (diff != null && diff < -10) {
    title = "Lakši dan je i dalje dan.";
    message = `${name}nije svaki trening za rekord. Došla si i odradila, a doslednost pobeđuje savršenstvo.`;
  } else {
    title = pick(["Odrađeno.", "Još jedan u kasu.", "Ovako se gradi forma koja traje."], r.date);
    message = `${name}${pick(["još jedan trening na računu. Forma koja traje gradi se baš ovakvim danima.", "nisi čekala motivaciju, napravila si sistem. Bravo.", "jedan trening manje između tebe i cilja."], r.date + "m")}`;
  }

  const goals: string[] = [];
  if (ctx.weekPlanned > 0) {
    const left = ctx.weekPlanned - done;
    goals.push(left > 0 ? `Još ${left} ${plural(left, "trening", "treninga", "treninga")} do nedeljnog cilja (${done}/${ctx.weekPlanned})` : `Nedeljni cilj ispunjen: ${done}/${ctx.weekPlanned}`);
  }
  if (r.top) {
    const step = r.top.weight >= 20 ? 2.5 : 1;
    goals.push(`Sledeća stepenica: ${r.top.name} ${formatNumber(r.top.weight + step, 2)} kg × ${r.top.reps}`);
  }
  const streak = ctx.streakWeeks + 1;
  if (streak >= 2) goals.push(`${streak} ${plural(streak, "nedelja", "nedelje", "nedelja")} zaredom sa treningom. Ne prekidaj niz.`);
  else if (ctx.race && ctx.race.daysLeft > 0 && ctx.race.daysLeft <= 180) goals.push(`${ctx.race.daysLeft} ${plural(ctx.race.daysLeft, "dan", "dana", "dana")} do starta: ${ctx.race.name}`);
  return { title, message, goals: goals.slice(0, 3) };
}

/** Weeks in a row, before the current one, with at least one completed workout. */
export function streakWeeks(weekStarts: string[], currentWeek: string): number {
  const set = new Set(weekStarts);
  let n = 0;
  let d = new Date(currentWeek + "T12:00:00Z");
  for (;;) {
    d = new Date(d.getTime() - 7 * 86400000);
    if (!set.has(d.toISOString().slice(0, 10))) return n;
    n++;
  }
}
