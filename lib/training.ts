import { THEMES } from "./levels";

export const difficulties = [800, 1000, 1200, 1400, 1600, 1800, 2000, 2300, 2600];
export const validMotif = (value: unknown): value is string =>
  typeof value === "string" && Object.hasOwn(THEMES, value);

export function trainingOptions(query: Record<string, string | string[] | undefined>) {
  const rating = typeof query.rating === "string" ? Number(query.rating) : NaN;
  return {
    tag: validMotif(query.tag) ? query.tag : "",
    rating: difficulties.includes(rating) ? rating : 1200,
    daily: query.daily === "1",
  };
}

export function trainingLink(tag: string, rating: number | null) {
  const nearest = difficulties.reduce((a, b) =>
    Math.abs(b - (rating ?? 1200)) < Math.abs(a - (rating ?? 1200)) ? b : a);
  const qs = new URLSearchParams({ rating: String(nearest) });
  if (validMotif(tag)) qs.set("tag", tag);
  return "/training?" + qs;
}

type Skill = { motif: string; attempts: number; successes: number; due_at: string };
export function recommendations(skills: Skill[], now: number) {
  const ranked = skills.filter(s => validMotif(s.motif) && s.attempts >= 2)
    .sort((a,b) => a.successes/a.attempts - b.successes/b.attempts || b.attempts - a.attempts || a.motif.localeCompare(b.motif));
  const weak = ranked.find(s => s.successes < s.attempts);
  const review = ranked.filter(s => s !== weak && Date.parse(s.due_at) <= now)
    .sort((a,b) => Date.parse(a.due_at) - Date.parse(b.due_at)).slice(0, 3);
  return { weak, review };
}

const dayFormat = new Intl.DateTimeFormat("sv-SE", {timeZone:"Europe/Moscow", year:"numeric", month:"2-digit", day:"2-digit"});
const weekday = new Intl.DateTimeFormat("ru-RU", {timeZone:"Europe/Moscow", weekday:"short"});
const dateLabel = new Intl.DateTimeFormat("ru-RU", {timeZone:"Europe/Moscow", day:"numeric", month:"long"});
export function activityWeek(attempts: {created_at:string; solved:boolean}[], now: number) {
  const days = Array.from({length:7}, (_,i) => {
    const date = now - (6-i)*86400000;
    return { day:dayFormat.format(date), label:weekday.format(date), date:dateLabel.format(date), count:0, solved:0 };
  });
  for (const attempt of attempts) {
    const date = Date.parse(attempt.created_at);
    if (!Number.isFinite(date)) continue;
    const day = days.find(d => d.day === dayFormat.format(date));
    if (day) { day.count++; day.solved += Number(attempt.solved); }
  }
  return days;
}

export function duration(seconds: number) {
  if (seconds < 60) return seconds + " с";
  const minutes = Math.floor(seconds/60);
  return minutes < 60 ? minutes + " мин" : Math.floor(minutes/60) + " ч " + minutes%60 + " мин";
}
