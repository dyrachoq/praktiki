import type { Task } from "./data";

const normalize = (text: string) =>
  text.toLocaleLowerCase("ru-RU").replaceAll("ё", "е");

export function taskSearch(tasks: Task[]) {
  const index = tasks.map((task) => ({
    task,
    text: normalize(
      [task.title, task.course, task.teacher, task.desc].join(" "),
    ),
  }));
  return (query: string) => {
    const words = normalize(query).trim().split(/\s+/);
    return index
      .filter(({ text }) => words.every((word) => text.includes(word)))
      .map(({ task }) => task);
  };
}
