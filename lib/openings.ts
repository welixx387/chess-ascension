import white from "@/content/openings-white.json";
import black from "@/content/openings-black.json";
import type { Lesson } from "./types";

type OpeningUnit = Omit<Lesson, "fen" | "need" | "theme"> & { setup: string; prompt: string };
type CourseContent = { id: number; title: string; summary: string; lessons: OpeningUnit[] };
type OpeningCourse = CourseContent & { side: "white" | "black" };

export const openingCourses: OpeningCourse[] = [
  ...(white as CourseContent[]).map(course => ({ ...course, side: "white" as const })),
  ...(black as CourseContent[]).map(course => ({ ...course, side: "black" as const })),
];

export function getOpeningLesson(courseId: number, number: number) {
  const course = openingCourses.find(candidate => candidate.id === courseId);
  const unit = course?.lessons[number - 1];
  if (!course || !unit) return null;
  const { setup, prompt, line, branches, ...content } = unit;
  const lesson: Lesson = {
    ...content,
    need: "Достаточно знать ходы фигур и правила рокировки. На доске можно пройти вариант с первого хода.",
    fen: "start",
    theme: "opening",
    line: setup + " " + line,
    branches: branches?.map(branch => setup + " " + branch),
  };
  return { course, lesson, exercise: { ply: setup.split(/\s+/).length, prompt } };
}
