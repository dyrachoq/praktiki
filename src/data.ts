export type Resource = { title: string; url: string };
export type Task = {
  id: string;
  course: string;
  title: string;
  desc: string;
  due: string;
  created: string;
  teacher: string;
  url: string;
  materials: Resource[];
  mine: Resource[];
  status: string;
};
export type Plan = { day: string; priority: number; color: number };
export type Plans = Record<string, Plan>;
export function dateKey(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function shift(d: Date, n: number) {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}
export const monday = (d: Date) => shift(d, -((d.getDay() + 6) % 7));
export function demo(today: Date) {
  const first = monday(today);
  const subjects = [
    ["Разработка ПО", "Алексей Игоревич Орлов"],
    ["Веб-технологии", "Мария Олеговна Крылова"],
    ["Операционные системы", "Виктор Андреевич Климов"],
    ["Философия", "Елена Сергеевна Волкова"],
    ["Компьютерные сети", "Дмитрий Ильич Котов"],
    ["Защита информации", "Анна Петровна Соколова"],
  ];
  const tasks: Task[] = [],
    plans: Plans = {};
  function add(
    course: number,
    offset: number | null,
    time: string,
    title: string,
    priority: number,
    desc: string,
    file = "",
    done = false,
  ) {
    const id = "demo/" + tasks.length;
    const due =
      offset === null ? "" : dateKey(shift(first, offset)) + "T" + time + ":00";
    const [name, teacher] = subjects[course];
    tasks.push({
      id,
      title,
      due,
      course: name,
      teacher,
      desc,
      created: shift(first, (offset ?? 4) - 7).toISOString(),
      status: done ? "TURNED_IN" : "CREATED",
      url: "",
      materials: file ? [{ title: file, url: "" }] : [],
      mine: done ? [{ title: "Отчёт.pdf", url: "" }] : [],
    });
    plans[id] = { day: "", priority, color: course };
  }
  add(
    0,
    0,
    "17:00",
    "Загрузка приложений А и Б",
    2,
    "Собери оба проекта и сравни время запуска. Добавь таблицу результатов в отчёт.",
    "Методичка.pdf",
    true,
  );
  add(
    1,
    0,
    "23:59",
    "Защита формы входа и CAPTCHA",
    3,
    "Добавь проверку формы и CAPTCHA. Приложи ссылку на репозиторий и скриншоты тестов.",
    "Практическая №4.pdf",
    true,
  );
  add(
    2,
    1,
    "15:20",
    "Управление памятью",
    3,
    "Изучи распределение оперативной памяти между процессами. Зафиксируй результаты до и после запуска приложений.",
    "Практическая №4.docx",
  );
  add(
    0,
    1,
    "18:00",
    "Практическая работа №3",
    1,
    "Напиши модуль для обработки данных и покрой его тестами.",
  );
  add(
    1,
    2,
    "12:00",
    "Тест по HTML и CSS",
    2,
    "Повтори семантические теги и свойства flex-контейнера.",
  );
  add(
    4,
    2,
    "23:59",
    "Настройка локальной сети",
    3,
    "Нарисуй схему сети, укажи адреса узлов и проверь связь между ними.",
    "Схема сети.pdf",
  );
  add(
    3,
    3,
    "14:00",
    "Немецкая классическая философия",
    1,
    "Составь краткий конспект и сравни взгляды Канта и Гегеля.",
    "Вопросы к семинару.pdf",
  );
  add(
    0,
    3,
    "19:30",
    "Установка удалённого подключения",
    2,
    "Настрой подключение на учебном стенде и приложи отчёт о работе.",
  );
  add(
    1,
    3,
    "23:59",
    "Лабораторная работа №2",
    0,
    "Сверстай адаптивную страницу по макету.",
    "Макет.pdf",
  );
  add(
    5,
    4,
    "08:30",
    "Практическая №4. OpenSSL",
    3,
    "Изучи назначение сертификатов и опиши структуру учебного сертификата. Оформи результаты в отчёте.",
    "Задание OpenSSL.pdf",
  );
  add(
    2,
    4,
    "23:59",
    "Итоговое тестирование",
    2,
    "Повтори темы модуля и пройди итоговый тест.",
  );
  add(
    4,
    5,
    "16:00",
    "Топологии сетей",
    1,
    "Подготовь таблицу сравнения трёх топологий.",
  );
  add(
    3,
    7,
    "14:30",
    "Эссе о свободе воли",
    2,
    "Подготовь эссе объёмом до двух страниц.",
  );
  add(
    5,
    9,
    "18:00",
    "Защита данных",
    3,
    "Опиши принципы разграничения доступа.",
    "Задание.pdf",
  );
  add(
    1,
    null,
    "",
    "Портфолио проектов",
    0,
    "Собери лучшие проекты за семестр.",
  );
  add(0, null, "", "Рефакторинг кода", 0, "Упрости структуру модулей проекта.");
  return { tasks, plans };
}
