import type { Task } from "./data";

type Event = { tasks?: Task[]; error?: number; complete?: boolean };

// HTTP chunks can split both JSON records and UTF-8 characters.
export async function* readCourses(body: NonNullable<Response["body"]>) {
  const stream = body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = "";
  try {
    while (true) {
      const chunk = await stream.read();
      if (chunk.done) break;
      const lines = (buf + chunk.value).split("\n");
      buf = lines.pop()!;
      for (const line of lines) {
        if (!line) continue;
        const part: Event = JSON.parse(line);
        if (part.error)
          throw Error(
            part.error === 403
              ? "Google не дал доступ. Проверь разрешения Classroom."
              : "Загрузились не все курсы. Попробуй обновить ещё раз.",
          );
        if (part.complete) return;
        if (part.tasks) yield part.tasks;
      }
    }
    throw Error("Загрузка прервалась. Обнови задания ещё раз.");
  } finally {
    await stream.cancel();
  }
}
