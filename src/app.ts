import { readCourses } from "./import";
import { taskSearch } from "./search";

import {
  demo,
  dateKey,
  shift,
  monday,
  Task,
  Plan,
  Plans,
  Resource,
} from "./data";
const standalone =
  location.hostname.endsWith(".github.io") || location.search === "?demo";
const $ = (s: string) => document.querySelector<HTMLElement>(s)!;
const topbar = $("#top"),
  bar = $("#bar"),
  grid = $("#grid"),
  pop = $("#popup"),
  toast = $("#toast"),
  dialog = document.querySelector("dialog")!;
const icon = (name: string) =>
  `<svg class="icon" aria-hidden="true"><use href="./icons.svg#${name}"/></svg>`;
const esc = (v: string) =>
  v
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const today = new Date();
const parse = (day: string) => new Date(day + "T12:00:00");
const fmt = (d: Date, opt: Intl.DateTimeFormatOptions) =>
  d.toLocaleDateString("ru-RU", opt);
const hour = (s: string) =>
  new Date(s).toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  });
const short = (day: string) =>
  fmt(parse(day), { day: "numeric", month: "short" }).replace(".", "");
const full = (s: string) =>
  s
    ? fmt(new Date(s), { day: "numeric", month: "long", year: "numeric" }) +
      " в " +
      hour(s)
    : "Без срока";
const months =
  "Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь".split(
    " ",
  );
const weekdays = "Пн Вт Ср Чт Пт Сб Вс".split(" ");
const priorities = ["Без отметки", "Низкая", "Средняя", "Высокая"];
const colors = [
  "Лавандовый",
  "Мятный",
  "Персиковый",
  "Розовый",
  "Голубой",
  "Лимонный",
  "Сиреневый",
  "Серый",
];
const fieldNames = {
  course: "Название курса",
  teacher: "Преподаватель",
  due: "Срок сдачи",
  status: "Статус сдачи",
  files: "Материалы",
  mine: "Мои вложения",
};
type Field = keyof typeof fieldNames;
const defaults = {
  course: true,
  teacher: false,
  due: true,
  status: true,
  files: true,
  mine: false,
};
const views = ["Неделя", "2 недели", "Месяц"];
function read<T>(key: string, fallback: T): T {
  try {
    return (
      JSON.parse(localStorage.getItem("praktiki:" + key) ?? "null") ?? fallback
    );
  } catch {
    return fallback;
  }
}
function saveLocal(key: string, value: unknown) {
  localStorage.setItem("praktiki:" + key, JSON.stringify(value));
}
let fields = { ...defaults, ...read("fields", defaults) },
  view = read("view", 0),
  anchor = today;
let account = { enabled: false, signedIn: false, name: "" },
  tasks: Task[] = [],
  plans: Plans = {},
  samples: Plans = {};
let course = "",
  status = "",
  priority = "",
  active = "",
  drag = "",
  loading = false,
  warning = "",
  saving = false;
let courses: string[] = [],
  byId = new Map<string, Task>();
const demoKey = "demo:" + dateKey(monday(today));
const personal = (t: Task) => t.id.startsWith("personal/");
const real = (t: Task) => (t.due ? dateKey(new Date(t.due)) : "");
const plan = (t: Task): Plan =>
  plans[t.id] ?? samples[t.id] ?? { day: "", color: -1, priority: 0 };
const planned = (t: Task) => plan(t).day || real(t);
const moved = (t: Task) => planned(t) !== real(t);
const done = (t: Task) => ["TURNED_IN", "RETURNED", "DONE"].includes(t.status);
function state(t: Task) {
  if (personal(t) && done(t)) return "Выполнено";
  if (t.status === "RETURNED") return "Возвращено";
  if (done(t)) return "Сдано";
  if (!t.status) return "Нет данных";
  if (t.due && new Date(t.due) < new Date()) return "Просрочено";
  return personal(t) ? "Не выполнено" : "Не сдано";
}
function color(t: Task) {
  const c = plan(t).color;
  return c < 0 ? courses.indexOf(t.id.split("/")[0]) % colors.length : c;
}
let timer = 0;
function message(s: string) {
  clearTimeout(timer);
  toast.textContent = s;
  toast.hidden = false;
  timer = window.setTimeout(() => (toast.hidden = true), 3200);
}
const filter = (t: Task) =>
  (!course || t.course === course) &&
  (!status || (status === "done" ? done(t) : !done(t))) &&
  (!priority || String(plan(t).priority) === priority);
function dateRange() {
  if (view !== 2) return { start: monday(anchor), days: view === 0 ? 7 : 14 };
  const start = monday(new Date(anchor.getFullYear(), anchor.getMonth(), 1));
  const last = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
  return {
    start,
    days:
      Math.ceil(
        (Math.round((last.getTime() - start.getTime()) / 86400000) + 1) / 7,
      ) * 7,
  };
}
function navigate(n: number) {
  anchor =
    view === 2
      ? new Date(anchor.getFullYear(), anchor.getMonth() + n, 1)
      : shift(anchor, (view + 1) * 7 * n);
  render();
}
function heading() {
  const { start, days } = dateRange(),
    end = shift(start, days - 1);
  if (view === 2 || start.getMonth() === end.getMonth())
    return (
      months[anchor.getMonth()] + " <span>" + anchor.getFullYear() + "</span>"
    );
  return (
    short(dateKey(start)) +
    (start.getFullYear() !== end.getFullYear()
      ? " " + start.getFullYear()
      : "") +
    " – " +
    short(dateKey(end)) +
    " <span>" +
    end.getFullYear() +
    "</span>"
  );
}
function card(t: Task, ghost = false) {
  const p = plan(t),
    late = real(t) && planned(t) > real(t);
  const due = t.due
    ? (moved(t) && !ghost ? short(real(t)) + " · " : "") + hour(t.due)
    : "Без срока";
  return `<button type="button" class="card c${color(t)} ${ghost ? "ghost" : ""}" data-id="${esc(t.id)}" draggable="${!ghost}" ${ghost ? 'tabindex="-1" aria-hidden="true"' : ""}>
 <span class="subject">${personal(t) ? `<span class="personalMark" title="Личное задание">${icon("user-round")}</span>` : ""}${fields.course ? `<span>${esc(t.course)}</span>` : ""}<i class="dot p${p.priority}" title="${priorities[p.priority]}"></i></span>
 <b>${esc(t.title)}</b>
 ${fields.teacher ? `<small>${esc(t.teacher || "Преподаватель не указан")}</small>` : ""}
 <span class="meta">${fields.due ? `<span class="${late ? "late" : ""}">${icon("clock-3")}${due}</span>` : ""}
 ${fields.files && t.materials.length ? `<span title="Материалы">${icon("paperclip")}${t.materials.length}</span>` : ""}
 ${fields.mine ? `<span title="Мои вложения">${icon("file-up")}${t.mine.length}</span>` : ""}
 ${fields.status ? `<span class="check" title="${state(t)}" aria-label="${state(t)}">${done(t) ? icon("circle-check") : state(t) === "Просрочено" ? icon("circle-alert") : icon("circle")}</span>` : ""}</span>
 </button>`;
}
function render(scroll = false) {
  hideGhost();
  const unscheduled = tasks.filter((t) => !planned(t));
  topbar.innerHTML = `<div class="brand"><img src="./logo.svg" alt="">Практики</div>
 <div class="right">
 <button class="primary create" data-action="create" title="Создать задание" aria-label="Создать задание">${icon("plus")}<span>Задание</span></button>
 <button class="round search" title="Поиск заданий (/)" aria-label="Поиск заданий" data-action="search">${icon("search")}</button>
 <button class="plain inbox" title="Без срока" data-action="inbox">${icon("inbox")}Без срока <em>${unscheduled.length}</em></button>
 ${account.signedIn ? `<button class="round" data-action="reload" title="Обновить">${icon("refresh-cw")}</button>` : ""}
 ${account.enabled && !account.signedIn ? '<a class="primary login" href="/auth/google">Войти через Google</a>' : `<button class="profile" data-action="account"><span class="avatar">${account.signedIn ? esc(account.name.slice(0, 1)) : icon("user-round")}</span><span>${esc(account.signedIn ? account.name.split(" ")[0] || "Профиль" : "Демо")}</span>${icon("chevron-down")}</button>`}</div>`;
  bar.innerHTML = `<div class="period"><h1>${heading()}</h1>
 <div class="arrows"><button data-action="prev" title="Назад">${icon("chevron-left")}</button><button data-action="next" title="Вперёд">${icon("chevron-right")}</button></div>
 <button class="pill" data-action="today">Сегодня</button></div>
 <div class="tools">
 <div class="switch">${views.map((v, i) => `<button data-action="view" data-value="${i}" class="${view === i ? "on" : ""}">${v}</button>`).join("")}</div>
 <button class="pill course" data-action="courses">${icon("layers")}<span>${esc(course || "Все курсы")}</span>${icon("chevron-down")}</button>
 <button class="pill ${status || priority ? "selected" : ""}" data-action="filters" title="Фильтры и вид карточек">${icon("sliders-horizontal")}<span>Фильтры</span></button></div>`;
  const notice = $("#notice");
  notice.textContent =
    loading && !tasks.length
      ? "Загружаю курсы…"
      : warning ||
        (account.enabled && !account.signedIn
          ? "Сейчас показаны примеры. Войди через Google, чтобы увидеть свои задания."
          : "");
  topbar
    .querySelector('[data-action="reload"]')
    ?.classList.toggle("syncing", loading);
  const { start, days } = dateRange();
  const selected = tasks
    .filter(filter)
    .sort((a, b) => a.due.localeCompare(b.due));
  const map = new Map<string, Task[]>();
  for (const t of selected) {
    const k = planned(t);
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(t);
  }
  grid.className = "v" + view;
  const html = Array.from({ length: days }, (_, n) => {
    const d = shift(start, n),
      key = dateKey(d),
      list = map.get(key) || [];
    return `<section data-day="${key}" class="${key === dateKey(today) ? "today" : ""} ${view === 2 && d.getMonth() !== anchor.getMonth() ? "outside" : ""}">
 <div class="date"><span>${weekdays[n % 7]}</span><strong>${d.getDate()}</strong></div>
 <div class="stack">${list.map((t) => card(t)).join("")}</div></section>`;
  }).join("");
  // Keep the native drag source connected until drop or cancellation.
  const page = grid.querySelector(".sheet:not(.parked)");
  if (drag && page?.querySelector(".dragging")) page.classList.add("parked");
  else page?.remove();
  grid.insertAdjacentHTML("beforeend", `<div class="sheet">${html}</div>`);
  $("footer").innerHTML =
    `<span>${icon("move")}Для смены недели задержи карточку у края календаря</span><div>${[3, 2, 1].map((i) => `<span><i class="dot p${i}"></i>${priorities[i]}</span>`).join("")}</div>`;
  if (scroll) {
    const el =
      grid.querySelector<HTMLElement>('[data-day="' + dateKey(anchor) + '"]') ||
      grid.querySelector("section")!;
    grid.scrollLeft =
      el.offsetLeft -
      (innerWidth <= 640 ? 0 : (grid.clientWidth - el.clientWidth) / 2);
  }
}
function hideGhost() {
  grid.querySelector(".ghost")?.remove();
  grid.querySelector(".target")?.classList.remove("target");
  document.querySelector("#deadline")?.remove();
}
function ghost(t: Task, el: HTMLElement) {
  hideGhost();
  if (!t.due || !moved(t)) return;
  const target = grid.querySelector<HTMLElement>(`[data-day="${real(t)}"]`);
  if (target) {
    target.classList.add("target");
    target
      .querySelector(".stack")!
      .insertAdjacentHTML("beforeend", card(t, true));
    const box = target.querySelector(".ghost")!.getBoundingClientRect();
    const bounds = grid.getBoundingClientRect();
    if (
      box.left >= bounds.left &&
      box.right <= bounds.right &&
      box.bottom < innerHeight
    )
      return;
  }
  const rect = el.getBoundingClientRect();
  const tip = document.createElement("span");
  tip.id = "deadline";
  tip.textContent = "Сдать до " + full(t.due);
  document.body.append(tip);
  tip.style.top = Math.max(0, rect.top - 44) + "px";
  tip.style.left =
    Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, rect.left)) + "px";
}
let edge = 0,
  edgeTimer = 0;
function armEdge(dir: number) {
  if (edge === dir) return;
  clearTimeout(edgeTimer);
  edge = dir;
  grid.removeAttribute("data-edge");
  if (!dir) return;
  grid.dataset.edge = dir < 0 ? "left" : "right";
  edgeTimer = window.setTimeout(() => {
    if (!drag || edge !== dir) return;
    grid.removeAttribute("data-edge");
    navigate(dir);
    if (grid.scrollWidth > grid.clientWidth)
      grid.scrollLeft = dir < 0 ? grid.scrollWidth : 0;
    const { start, days } = dateRange();
    message(
      short(dateKey(start)) + " – " + short(dateKey(shift(start, days - 1))),
    );
  }, 680);
}
function endDrag() {
  armEdge(0);
  drag = "";
  queueMicrotask(flushImport);
  grid.querySelector(".parked")?.remove();
  grid
    .querySelectorAll(".over,.dragging")
    .forEach((el) => el.classList.remove("over", "dragging"));
}
const closest = (e: Event, s: string) =>
  (e.target as Element).closest<HTMLElement>(s);
grid.ondragstart = (e) => {
  const el = closest(e, ".card");
  if (!el || saving) {
    e.preventDefault();
    return;
  }
  hideGhost();
  drag = el.dataset.id!;
  e.dataTransfer!.setData("text/plain", drag);
  e.dataTransfer!.effectAllowed = "move";
  el.classList.add("dragging");
};
grid.ondragenter = grid.ondragover = (e) => {
  if (!drag) return;
  e.preventDefault();
  const b = grid.getBoundingClientRect();
  const width = Math.min(60, b.width * 0.095);
  const left = e.clientX - b.left < width && grid.scrollLeft <= 1;
  const right =
    b.right - e.clientX < width &&
    grid.scrollLeft + grid.clientWidth >= grid.scrollWidth - 1;
  armEdge(left ? -1 : right ? 1 : 0);
  grid.querySelector(".over")?.classList.remove("over");
  closest(e, "section")?.classList.add("over");
};
grid.ondragleave = (e) => {
  if (!grid.contains(e.relatedTarget as Node | null)) {
    armEdge(0);
    grid.querySelector(".over")?.classList.remove("over");
  }
};
grid.ondragend = endDrag;
grid.ondrop = (e) => {
  e.preventDefault();
  const t = byId.get(drag),
    day = closest(e, "section")?.dataset.day;
  endDrag();
  if (t && day && day !== planned(t)) void update(t, { ...plan(t), day });
};

function preview(e: Event) {
  const el = closest(e, ".card:not(.ghost)");
  if (
    el &&
    !drag &&
    !dialog.open &&
    !(e instanceof PointerEvent && e.pointerType === "touch")
  )
    ghost(byId.get(el.dataset.id!)!, el);
}
grid.addEventListener("pointerover", preview);
grid.addEventListener("focusin", preview);
grid.addEventListener("pointerleave", hideGhost);
grid.addEventListener("focusout", hideGhost);
grid.addEventListener("pointerout", (e) => {
  if (
    closest(e, ".card") &&
    !closest(e, ".card")?.contains(e.relatedTarget as Node)
  )
    hideGhost();
});

function popup(el: HTMLElement, body: string) {
  pop.innerHTML = body;
  pop.hidden = false;
  const box = el.getBoundingClientRect();
  pop.style.top = box.bottom + 8 + "px";
  pop.style.left =
    Math.max(
      8,
      Math.min(innerWidth - pop.offsetWidth - 8, box.right - pop.offsetWidth),
    ) + "px";
  pop.style.maxHeight = Math.max(140, innerHeight - box.bottom - 22) + "px";
}
function options(el: HTMLElement) {
  popup(
    el,
    `<h3>Фильтры</h3>
 <label>Сдача<select id="status">${["Все", "Не завершено", "Завершено"].map((v, i) => choice(["", "open", "done"][i], v, status)).join("")}</select></label>
 <label>Важность<select id="priority">${choice("", "Любая", priority)}${priorities.map((v, i) => choice(String(i), v, priority)).join("")}</select></label>
 <hr><h3>На карточке</h3>
 ${(Object.keys(fieldNames) as Field[]).map((k) => `<label>${fieldNames[k]}<input type="checkbox" data-field="${k}" ${fields[k] ? "checked" : ""}></label>`).join("")}
 <button class="pill" data-action="reset">Сбросить</button>`,
  );
}
const choice = (value: string, title: string, current: string) =>
  `<option value="${value}" ${current === value ? "selected" : ""}>${title}</option>`;
pop.onchange = (e) => {
  const input = e.target as HTMLInputElement;
  if (input.dataset.field) {
    fields[input.dataset.field as Field] = input.checked;
    saveLocal("fields", fields);
  } else if (input.id === "status") status = input.value;
  else priority = input.value;
  render();
};
function modal(title: string, html: string) {
  hideGhost();
  dialog.innerHTML = `<div class="dialogHead"><h2 id="modal-title">${esc(title)}</h2><button class="round" data-action="close" title="Закрыть">${icon("x")}</button></div>${html}`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function link(url: string) {
  try {
    return new URL(url).protocol === "https:" ? esc(url) : "";
  } catch {
    return "";
  }
}
function resources(items: Resource[]) {
  return items
    .map((f) =>
      link(f.url)
        ? `<a class="resource" target="_blank" rel="noopener noreferrer" href="${link(f.url)}">${icon("paperclip")}${esc(f.title)}${icon("arrow-up-right")}</a>`
        : `<span class="resource">${icon("paperclip")}${esc(f.title)}${account.signedIn ? "" : " · пример"}</span>`,
    )
    .join("");
}
function findTasks(inbox: boolean) {
  const items = tasks
    .filter((t) => !inbox || !planned(t))
    .sort(
      (a, b) =>
        Number(done(a)) - Number(done(b)) ||
        (planned(a) || "z").localeCompare(planned(b) || "z"),
    );
  const search = taskSearch(items);
  modal(
    inbox ? "Без срока" : "Поиск заданий",
    `
 <label class="searchBox">${icon("search")}<input type="search" id="query" aria-label="Поиск" placeholder="Название, курс или преподаватель" autocomplete="off"></label>
 <p class="counter" role="status"></p><div class="results"></div>`,
  );
  const input = $("#query") as HTMLInputElement;
  const list = $(".results");
  function show() {
    const matches = search(input.value);
    $(".counter").textContent = matches.length
      ? "Найдено " + matches.length + " из " + items.length
      : !items.length && inbox
        ? "Все задания распределены"
        : "Ничего не найдено";
    list.innerHTML = matches
      .map((t) => {
        const day = planned(t);
        return `<button class="result" data-id="${esc(t.id)}"><span class="tag c${color(t)}">${esc(t.course)}</span>
       <b>${esc(t.title)}</b><small>${day ? "В плане " + short(day) : "Без срока"} · ${state(t)}</small></button>`;
      })
      .join("");
    list.scrollTop = 0;
  }
  input.oninput = show;
  input.onkeydown = (e) => {
    if (e.key === "Enter" && list.children.length === 1)
      list.querySelector("button")?.click();
  };
  show();
  input.focus();
}
function detail(t: Task) {
  if (personal(t)) return editor(t);
  active = t.id;
  const p = plan(t);
  modal(
    t.title,
    `<div class="details">
 <div class="tag c${color(t)}">${esc(t.course)}</div>
 <p>${esc(t.teacher || "Имя преподавателя недоступно")}</p>
 <dl><dt>Задано</dt><dd>${full(t.created)}</dd>
 <dt>Сдать до</dt><dd>${full(t.due)}</dd>
 <dt>Статус</dt><dd>${state(t)}</dd></dl>
 <p class="desc">${esc(t.desc || "Нет описания")}</p>
 ${t.materials.length ? "<h3>Материалы преподавателя</h3>" + resources(t.materials) : ""}
 <h3>Мои вложения</h3>${resources(t.mine) || "<p>Ничего не прикреплено</p>"}
 <hr><h3>Личный план</h3>
 <label>День работы<input id="day" type="date" min="0001-01-01" max="9999-12-31" value="${planned(t)}"></label>
 <button class="text" data-action="original">${t.due ? "Вернуть на срок сдачи" : "Убрать из плана"}</button>
 <div id="late"></div>
 <label>Важность<select id="rank">${priorities.map((v, i) => choice(String(i), v, String(p.priority))).join("")}</select></label>
 <div class="colors">${colors.map((v, i) => `<button class="c${i} ${color(t) === i ? "picked" : ""}" title="${v}" data-action="paint" data-value="${i}">${icon("check")}</button>`).join("")}</div>
 <div id="saveError" role="alert"></div>
 <div class="actions">${link(t.url) ? `<a class="pill" target="_blank" rel="noopener noreferrer" href="${link(t.url)}">Перейти в Classroom ${icon("external-link")}</a>` : "<span>Демо · данные для примера</span>"}
 <button class="primary" data-action="save">Сохранить</button></div></div>`,
  );
  ($("#day") as HTMLInputElement).oninput = checkLate;
  checkLate();
}
const dayInput = () => $("#day") as HTMLInputElement;
function checkLate() {
  const due = real(byId.get(active)!);
  $("#late").textContent =
    due && dayInput().value > due ? "Планируешь работу после срока сдачи" : "";
}
function editor(t?: Task) {
  active = t?.id || "";
  const p = t
    ? plan(t)
    : { day: "", priority: Number(priority || 0), color: 0 };
  const due = t ? real(t) : dateKey(anchor);
  const courses = [...new Set(tasks.map((x) => x.course))];
  const selected = t ? color(t) : 0;
  modal(
    t ? "Личное задание" : "Новое задание",
    `
 <form id="personal">
 <p>${account.signedIn ? "Только в твоём календаре. В Classroom не отправляется." : "Демо · сохранится только в этом браузере."}</p>
 <label>Название<input name="title" maxlength="200" required placeholder="Например, лабораторная № 9" value="${esc(t?.title || "")}"></label>
 <div class="pair">
 <label>Курс<input name="course" maxlength="200" list="courses" placeholder="Личное" value="${esc(t?.course ?? course)}"></label>
 <datalist id="courses">${courses.map((c) => `<option value="${esc(c)}"></option>`).join("")}</datalist>
 <label>Преподаватель<input name="teacher" maxlength="200" placeholder="Имя и фамилия" value="${esc(t?.teacher || "")}"></label>
 </div>
 <label>Описание<textarea name="desc" maxlength="10000" rows="3" placeholder="Что нужно сделать?">${esc(t?.desc || "")}</textarea></label>
 <div class="pair"><label>Сдать до<input name="due" type="date" min="0001-01-01" max="9999-12-31" value="${due}"></label>
 <label>Время<input name="time" type="time" value="${t?.due ? hour(t.due) : "23:59"}"></label></div>
 <div class="pair"><label>День работы<input id="day" name="day" type="date" min="0001-01-01" max="9999-12-31" value="${p.day}"></label>
 <label>Важность<select name="rank">${priorities.map((v, i) => choice(String(i), v, String(p.priority))).join("")}</select></label></div>
 <small id="hint"></small>
 <div class="colors">${colors.map((v, i) => `<button type="button" class="c${i} ${selected === i ? "picked" : ""}" title="${v}" data-action="paint" data-value="${i}">${icon("check")}</button>`).join("")}</div>
 <label class="completed"><input type="checkbox" name="done" ${t && done(t) ? "checked" : ""}>Выполнено</label>
 <div id="saveError" role="alert"></div>
 <div class="actions">${t ? '<button type="button" class="remove" data-action="remove">Удалить</button>' : '<button type="button" class="pill" data-action="close">Отмена</button>'}
 <button class="primary" type="submit">${t ? "Сохранить" : "Создать"}</button></div>
 </form>`,
  );
  const form = $("#personal") as HTMLFormElement;
  const field = (name: string) =>
    form.elements.namedItem(name) as HTMLInputElement;
  function hint() {
    const d = field("due").value,
      day = field("day").value;
    field("time").disabled = !d;
    $("#hint").textContent =
      day && d && day > d
        ? "День работы позже срока сдачи"
        : !day
          ? d
            ? "Без дня работы задание появится в день сдачи."
            : "Без обеих дат задание попадёт в «Без срока»."
          : "";
  }
  form.oninput = hint;
  hint();
  field("title").focus();
  form.onsubmit = (e) => {
    e.preventDefault();
    const date = field("due").value;
    const item: Task = {
      id: t?.id || "personal/" + crypto.randomUUID(),
      title: field("title").value.trim(),
      course: field("course").value.trim() || "Личное",
      desc: field("desc").value.trim(),
      teacher: field("teacher").value.trim(),
      due: date
        ? new Date(date + "T" + (field("time").value || "23:59")).toISOString()
        : "",
      created: t?.created || new Date().toISOString(),
      status: field("done").checked ? "DONE" : "CREATED",
      materials: [],
      mine: [],
      url: "",
    };
    if (!item.title) {
      $("#saveError").textContent = "Укажи название задания";
      return;
    }
    void update(
      item,
      {
        priority: Number(field("rank").value),
        color: Number($(".picked").dataset.value),
        day: dayInput().value,
      },
      true,
    );
  };
}
async function saveOwn(t: Task, p: Plan, remove: boolean) {
  const own = tasks.filter((x) => personal(x) && x.id !== t.id);
  if (account.signedIn) {
    const { title, course, teacher, desc, due, status } = t;
    const res = await fetch("/api/" + t.id, {
      method: remove ? "DELETE" : "PUT",
      headers: { "Content-Type": "application/json" },
      body: remove
        ? undefined
        : JSON.stringify({
            task: { title, course, teacher, desc, due, status },
            plan: p,
          }),
    });
    if (!res.ok)
      throw Error(
        res.status === 401
          ? "Сеанс завершён. Войди снова."
          : "Не удалось сохранить задание",
      );
    if (!remove) t.created = (await res.json()).created;
  }
  if (!remove) own.push(t);
  if (!account.signedIn)
    saveLocal(
      "personal",
      own.map((task) => ({ task, plan: task.id === t.id ? p : plan(task) })),
    );
  tasks = [...tasks.filter((x) => !personal(x)), ...own];
  index();
}
async function update(t: Task, p: Plan, fromDialog = false, remove = false) {
  if (saving) return;
  saving = true;
  if (p.day === real(t)) p.day = "";
  const next = { ...plans, [t.id]: p };
  const old = byId.has(t.id) ? planned(byId.get(t.id)!) : "";
  if (remove) delete next[t.id];
  try {
    if (personal(t)) await saveOwn(t, p, remove);
    else if (account.signedIn) {
      const res = await fetch(
        "/api/plan/" + t.id.split("/").map(encodeURIComponent).join("/"),
        {
          method: "PUT",
          body: JSON.stringify(p),
          headers: { "Content-Type": "application/json" },
        },
      );
      if (!res.ok)
        throw Error(
          res.status === 401
            ? "Сеанс завершён. Войди снова."
            : "Не удалось сохранить план",
        );
    } else saveLocal(demoKey, next);
    plans = next;
    if (fromDialog) {
      dialog.close();
      if (!remove && planned(t) && old !== planned(t))
        anchor = parse(planned(t));
      if (personal(t) && !remove && !filter(t)) priority = status = course = "";
      if (remove && course && !tasks.some((x) => x.course === course))
        course = "";
    }
    render(fromDialog);
    message(
      remove
        ? "Задание удалено"
        : personal(t) && !planned(t)
          ? "Сохранено в «Без срока»"
          : real(t) && planned(t) > real(t)
            ? "Дата в плане позже срока сдачи"
            : old === planned(t)
              ? "Изменения сохранены"
              : planned(t)
                ? "Запланировано на " + short(planned(t))
                : "Убрано из плана",
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Не удалось сохранить план";
    if (dialog.open && dialog.querySelector("#saveError"))
      $("#saveError").textContent = msg;
    else message(msg);
  } finally {
    saving = false;
    flushImport();
  }
}
function accountMenu(el: HTMLElement) {
  popup(
    el,
    account.signedIn
      ? `<h3>${esc(account.name)}</h3><a href="/auth/google">Войти снова</a><button data-action="logout">Выйти</button>`
      : `<h3>Деморежим</h3><p>Здесь примеры заданий. Изменения хранятся в этом браузере.</p>${standalone ? '<a class="pill" href="https://github.com/dyrachoq/praktiki" target="_blank" rel="noopener noreferrer">Исходный код на GitHub</a>' : account.enabled ? '<a href="/auth/google" class="primary">Войти через Google</a>' : '<button class="pill" data-action="setup">Подключить Google</button>'}`,
  );
}
document.addEventListener("click", async (e) => {
  const el = closest(e, "[data-action],.card,.result");
  if (!pop.contains(e.target as Node) || el) pop.hidden = true;
  if (!el) return;
  if (el.dataset.id) {
    detail(byId.get(el.dataset.id)!);
    return;
  }
  const value = el.dataset.value!;
  switch (el.dataset.action) {
    case "create":
      editor();
      break;
    case "remove": {
      const t = byId.get(active);
      if (t && personal(t) && confirm("Удалить задание «" + t.title + "»?"))
        await update(t, { ...plan(t) }, true, true);
      break;
    }
    case "close":
      dialog.close();
      break;
    case "today":
      anchor = today;
      render(true);
      break;
    case "prev":
      navigate(-1);
      break;
    case "next":
      navigate(1);
      break;
    case "view":
      view = Number(value);
      saveLocal("view", view);
      render(true);
      break;
    case "filters":
      options(el);
      break;
    case "reset":
      fields = { ...defaults };
      saveLocal("fields", fields);
      priority = status = course = "";
      render();
      break;
    case "account":
      accountMenu(el);
      break;
    case "setup":
      modal(
        "Подключение Google",
        "<p>Сейчас запущена демоверсия. Для входа нужны клиент Google OAuth и база PostgreSQL.</p><p>В папке проекта открой docs/setup.md и следуй инструкции. После настройки перезапусти сервер.</p>",
      );
      break;
    case "courses": {
      const items = ["", ...new Set(tasks.map((t) => t.course))];
      popup(
        el,
        items
          .map(
            (name) =>
              `<button data-action="course" data-value="${esc(name)}">${esc(name || "Все курсы")}${course === name ? icon("check") : ""}</button>`,
          )
          .join(""),
      );
      break;
    }
    case "course":
      course = value;
      render();
      break;
    case "search":
    case "inbox":
      findTasks(el.dataset.action === "inbox");
      break;
    case "original":
      dayInput().value = real(byId.get(active)!);
      checkLate();
      break;
    case "paint":
      dialog.querySelector(".picked")?.classList.remove("picked");
      el.classList.add("picked");
      break;
    case "save": {
      if (!dayInput().reportValidity()) return;
      const t = byId.get(active)!;
      const chosen = Number($(".picked").dataset.value);
      await update(
        t,
        {
          day: dayInput().value,
          priority: Number(($("#rank") as HTMLSelectElement).value),
          color: chosen === color(t) ? plan(t).color : chosen,
        },
        true,
      );
      break;
    }
    case "reload":
      await sync();
      break;
    case "logout": {
      const r = await fetch("/api/logout", { method: "POST" });
      if (r.ok) location.replace("/");
      else message("Не удалось выйти");
      break;
    }
  }
});
document.addEventListener("keydown", (e) => {
  if (!dialog.open && e.key === "/" && !e.ctrlKey && !e.metaKey) {
    e.preventDefault();
    pop.hidden = true;
    findTasks(false);
  }
  if (e.key === "Escape") pop.hidden = true;
});
window.addEventListener("resize", () => {
  pop.hidden = true;
  hideGhost();
});
function index() {
  byId = new Map(tasks.map((t) => [t.id, t]));
  courses = [...new Set(tasks.map((t) => t.id.split("/")[0]))].sort();
}
// Only replace Classroom records during import. Personal edits and plans stay live.
let pending: Task[] | undefined;
function paintImport() {
  if (drag || saving || dialog.open) return;
  if (pending) {
    tasks = [...tasks.filter(personal), ...pending];
    pending = undefined;
    index();
  }
  render();
}
function flushImport() {
  if (pending) paintImport();
}
dialog.addEventListener("close", flushImport);
async function sync(initial = false) {
  if (loading || saving) return;
  loading = true;
  warning = "";
  render();
  try {
    if (initial) {
      const res = await fetch("/api/tasks");
      if (!res.ok)
        throw Error(
          res.status === 401
            ? "Сеанс истёк. Войди снова через профиль."
            : "Не удалось загрузить личный план. Обнови страницу.",
        );
      const data = await res.json();
      tasks = data.tasks;
      plans = data.plans;
      index();
      render(true);
      if (!data.refresh) return;
    }
    const cached = tasks.some((t) => !personal(t));
    const r = await fetch("/api/classroom");
    if (r.status === 401)
      throw Error("Сеанс истёк. Войди снова через профиль.");
    if (!r.ok || !r.body) throw Error("Не удалось обновить Classroom.");
    const imported: Task[] = [];
    let last = 0;
    for await (const batch of readCourses(r.body)) {
      imported.push(...batch);
      if (
        !cached &&
        imported.length &&
        (!last || performance.now() - last > 200)
      ) {
        pending = imported;
        paintImport();
        last = performance.now();
      }
    }

    pending = imported;
    if (!initial) message("Задания обновлены");
  } catch (e) {
    warning = e instanceof Error ? e.message : "Не удалось обновить задания";
  } finally {
    loading = false;
    if (!pending) pending = tasks.filter((t) => !personal(t));
    paintImport();
  }
}
async function start() {
  if (!standalone)
    try {
      const r = await fetch("/api/session");
      if (!r.ok) throw Error();
      account = await r.json();
    } catch {
      warning = "Сервер недоступен. Показаны примеры.";
    }
  if (account.signedIn) return sync(true);
  const d = demo(today);
  tasks = d.tasks;
  samples = d.plans;
  plans = read(demoKey, {});
  for (const entry of read<{ task: Task; plan: Plan }[]>("personal", [])) {
    tasks.push(entry.task);
    plans[entry.task.id] = entry.plan;
  }
  if (location.search.includes("error=")) {
    warning =
      "Не удалось войти через Google. Проверь доступ к приложению. Показаны примеры.";
    history.replaceState(null, "", "/");
  }
  index();
  render(true);
}
void start();
