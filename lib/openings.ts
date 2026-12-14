import fs from "node:fs";
import path from "node:path";
import index from "@/content/openings-index.json";
import type { Lesson } from "./types";

import additions from "@/content/new-index.json";
export const openingCourses = [...index,...additions];
export type OpeningLine = {eco:string;name:string;line:string};
type Unit = Lesson & {number:number;ply:number;prompt:string;branchPly?:number};
type CourseData = {id:number; lessons:Unit[]; variants:OpeningLine[]};
const cache = new Map<string,CourseData[]>();

export function openingData(id:number) {
  const file = id===93 ? "openings-alien.json" :
    additions.some(c=>c.id===id) ? "openings-extra.json" :
    id===82 ? "openings-spanish.json" : "openings-paid.json";
  if (!cache.has(file)) {
    const src=path.join(process.cwd(),"content",file);
    cache.set(file,fs.existsSync(src)?JSON.parse(fs.readFileSync(src,"utf8")):[]);
  }
  return cache.get(file)?.find(c=>c.id===id);
}
export function openingChapter(id:string) {
  if (!/^\d\d-\d\d$/.test(id)) return null;
  const [mod,nth]=id.split("-").map(Number);
  const course=openingCourses.find(c=>c.id===mod);
  const chapter=course?.chapters.find(c=>c.number===nth);
  return course && chapter ? {course,chapter} : null;
}
export function getOpeningLesson(courseId:number, number:number) {
  const course=openingCourses.find(c=>c.id===courseId);
  if (!course) return null;
  const unit=openingData(courseId)?.lessons.find(u=>u.number===number);
  if (!unit) return null;
  const {ply,prompt,branchPly,...body}=unit;
  const lesson=branchPly===undefined?body:{...body,ply};
  const index=course.chapters.findIndex(c=>c.number===number);
  return {course,lesson,exercise:{ply,prompt,branchPly},next:course.chapters[index+1]?.number};
}
