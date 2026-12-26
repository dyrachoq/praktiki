// src/import.ts
async function* readCourses(body) {
  const stream = body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = "";
  try {
    while (true) {
      const chunk = await stream.read();
      if (chunk.done) break;
      const lines = (buf + chunk.value).split("\n");
      buf = lines.pop();
      for (const line of lines) {
        if (!line) continue;
        const part = JSON.parse(line);
        if (part.error)
          throw Error(
            part.error === 403 ? "Google \u043D\u0435 \u0434\u0430\u043B \u0434\u043E\u0441\u0442\u0443\u043F. \u041F\u0440\u043E\u0432\u0435\u0440\u044C \u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u0438\u044F Classroom." : "\u0417\u0430\u0433\u0440\u0443\u0437\u0438\u043B\u0438\u0441\u044C \u043D\u0435 \u0432\u0441\u0435 \u043A\u0443\u0440\u0441\u044B. \u041F\u043E\u043F\u0440\u043E\u0431\u0443\u0439 \u043E\u0431\u043D\u043E\u0432\u0438\u0442\u044C \u0435\u0449\u0451 \u0440\u0430\u0437."
          );
        if (part.complete) return;
        if (part.tasks) yield part.tasks;
      }
    }
    throw Error("\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430 \u043F\u0440\u0435\u0440\u0432\u0430\u043B\u0430\u0441\u044C. \u041E\u0431\u043D\u043E\u0432\u0438 \u0437\u0430\u0434\u0430\u043D\u0438\u044F \u0435\u0449\u0451 \u0440\u0430\u0437.");
  } finally {
    await stream.cancel();
  }
}

// src/search.ts
var normalize = (text) => text.toLocaleLowerCase("ru-RU").replaceAll("\u0451", "\u0435");
function taskSearch(tasks2) {
  const index2 = tasks2.map((task) => ({
    task,
    text: normalize(
      [task.title, task.course, task.teacher, task.desc].join(" ")
    )
  }));
  return (query) => {
    const words = normalize(query).trim().split(/\s+/);
    return index2.filter(({ text }) => words.every((word) => text.includes(word))).map(({ task }) => task);
  };
}

// src/data.ts
function dateKey(d) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0")
  ].join("-");
}
function shift(d, n) {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}
var monday = (d) => shift(d, -((d.getDay() + 6) % 7));
function demo(today2) {
  const first = monday(today2);
  const subjects = [
    ["\u0420\u0430\u0437\u0440\u0430\u0431\u043E\u0442\u043A\u0430 \u041F\u041E", "\u0410\u043B\u0435\u043A\u0441\u0435\u0439 \u0418\u0433\u043E\u0440\u0435\u0432\u0438\u0447 \u041E\u0440\u043B\u043E\u0432"],
    ["\u0412\u0435\u0431-\u0442\u0435\u0445\u043D\u043E\u043B\u043E\u0433\u0438\u0438", "\u041C\u0430\u0440\u0438\u044F \u041E\u043B\u0435\u0433\u043E\u0432\u043D\u0430 \u041A\u0440\u044B\u043B\u043E\u0432\u0430"],
    ["\u041E\u043F\u0435\u0440\u0430\u0446\u0438\u043E\u043D\u043D\u044B\u0435 \u0441\u0438\u0441\u0442\u0435\u043C\u044B", "\u0412\u0438\u043A\u0442\u043E\u0440 \u0410\u043D\u0434\u0440\u0435\u0435\u0432\u0438\u0447 \u041A\u043B\u0438\u043C\u043E\u0432"],
    ["\u0424\u0438\u043B\u043E\u0441\u043E\u0444\u0438\u044F", "\u0415\u043B\u0435\u043D\u0430 \u0421\u0435\u0440\u0433\u0435\u0435\u0432\u043D\u0430 \u0412\u043E\u043B\u043A\u043E\u0432\u0430"],
    ["\u041A\u043E\u043C\u043F\u044C\u044E\u0442\u0435\u0440\u043D\u044B\u0435 \u0441\u0435\u0442\u0438", "\u0414\u043C\u0438\u0442\u0440\u0438\u0439 \u0418\u043B\u044C\u0438\u0447 \u041A\u043E\u0442\u043E\u0432"],
    ["\u0417\u0430\u0449\u0438\u0442\u0430 \u0438\u043D\u0444\u043E\u0440\u043C\u0430\u0446\u0438\u0438", "\u0410\u043D\u043D\u0430 \u041F\u0435\u0442\u0440\u043E\u0432\u043D\u0430 \u0421\u043E\u043A\u043E\u043B\u043E\u0432\u0430"]
  ];
  const tasks2 = [], plans2 = {};
  function add(course2, offset, time, title, priority2, desc, file = "", done2 = false) {
    const id = "demo/" + tasks2.length;
    const due = offset === null ? "" : dateKey(shift(first, offset)) + "T" + time + ":00";
    const [name, teacher] = subjects[course2];
    tasks2.push({
      id,
      title,
      due,
      course: name,
      teacher,
      desc,
      created: shift(first, (offset ?? 4) - 7).toISOString(),
      status: done2 ? "TURNED_IN" : "CREATED",
      url: "",
      materials: file ? [{ title: file, url: "" }] : [],
      mine: done2 ? [{ title: "\u041E\u0442\u0447\u0451\u0442.pdf", url: "" }] : []
    });
    plans2[id] = { day: "", priority: priority2, color: course2 };
  }
  add(
    0,
    0,
    "17:00",
    "\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430 \u043F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u0439 \u0410 \u0438 \u0411",
    2,
    "\u0421\u043E\u0431\u0435\u0440\u0438 \u043E\u0431\u0430 \u043F\u0440\u043E\u0435\u043A\u0442\u0430 \u0438 \u0441\u0440\u0430\u0432\u043D\u0438 \u0432\u0440\u0435\u043C\u044F \u0437\u0430\u043F\u0443\u0441\u043A\u0430. \u0414\u043E\u0431\u0430\u0432\u044C \u0442\u0430\u0431\u043B\u0438\u0446\u0443 \u0440\u0435\u0437\u0443\u043B\u044C\u0442\u0430\u0442\u043E\u0432 \u0432 \u043E\u0442\u0447\u0451\u0442.",
    "\u041C\u0435\u0442\u043E\u0434\u0438\u0447\u043A\u0430.pdf",
    true
  );
  add(
    1,
    0,
    "23:59",
    "\u0417\u0430\u0449\u0438\u0442\u0430 \u0444\u043E\u0440\u043C\u044B \u0432\u0445\u043E\u0434\u0430 \u0438 CAPTCHA",
    3,
    "\u0414\u043E\u0431\u0430\u0432\u044C \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0443 \u0444\u043E\u0440\u043C\u044B \u0438 CAPTCHA. \u041F\u0440\u0438\u043B\u043E\u0436\u0438 \u0441\u0441\u044B\u043B\u043A\u0443 \u043D\u0430 \u0440\u0435\u043F\u043E\u0437\u0438\u0442\u043E\u0440\u0438\u0439 \u0438 \u0441\u043A\u0440\u0438\u043D\u0448\u043E\u0442\u044B \u0442\u0435\u0441\u0442\u043E\u0432.",
    "\u041F\u0440\u0430\u043A\u0442\u0438\u0447\u0435\u0441\u043A\u0430\u044F \u21164.pdf",
    true
  );
  add(
    2,
    1,
    "15:20",
    "\u0423\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u0438\u0435 \u043F\u0430\u043C\u044F\u0442\u044C\u044E",
    3,
    "\u0418\u0437\u0443\u0447\u0438 \u0440\u0430\u0441\u043F\u0440\u0435\u0434\u0435\u043B\u0435\u043D\u0438\u0435 \u043E\u043F\u0435\u0440\u0430\u0442\u0438\u0432\u043D\u043E\u0439 \u043F\u0430\u043C\u044F\u0442\u0438 \u043C\u0435\u0436\u0434\u0443 \u043F\u0440\u043E\u0446\u0435\u0441\u0441\u0430\u043C\u0438. \u0417\u0430\u0444\u0438\u043A\u0441\u0438\u0440\u0443\u0439 \u0440\u0435\u0437\u0443\u043B\u044C\u0442\u0430\u0442\u044B \u0434\u043E \u0438 \u043F\u043E\u0441\u043B\u0435 \u0437\u0430\u043F\u0443\u0441\u043A\u0430 \u043F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u0439.",
    "\u041F\u0440\u0430\u043A\u0442\u0438\u0447\u0435\u0441\u043A\u0430\u044F \u21164.docx"
  );
  add(
    0,
    1,
    "18:00",
    "\u041F\u0440\u0430\u043A\u0442\u0438\u0447\u0435\u0441\u043A\u0430\u044F \u0440\u0430\u0431\u043E\u0442\u0430 \u21163",
    1,
    "\u041D\u0430\u043F\u0438\u0448\u0438 \u043C\u043E\u0434\u0443\u043B\u044C \u0434\u043B\u044F \u043E\u0431\u0440\u0430\u0431\u043E\u0442\u043A\u0438 \u0434\u0430\u043D\u043D\u044B\u0445 \u0438 \u043F\u043E\u043A\u0440\u043E\u0439 \u0435\u0433\u043E \u0442\u0435\u0441\u0442\u0430\u043C\u0438."
  );
  add(
    1,
    2,
    "12:00",
    "\u0422\u0435\u0441\u0442 \u043F\u043E HTML \u0438 CSS",
    2,
    "\u041F\u043E\u0432\u0442\u043E\u0440\u0438 \u0441\u0435\u043C\u0430\u043D\u0442\u0438\u0447\u0435\u0441\u043A\u0438\u0435 \u0442\u0435\u0433\u0438 \u0438 \u0441\u0432\u043E\u0439\u0441\u0442\u0432\u0430 flex-\u043A\u043E\u043D\u0442\u0435\u0439\u043D\u0435\u0440\u0430."
  );
  add(
    4,
    2,
    "23:59",
    "\u041D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0430 \u043B\u043E\u043A\u0430\u043B\u044C\u043D\u043E\u0439 \u0441\u0435\u0442\u0438",
    3,
    "\u041D\u0430\u0440\u0438\u0441\u0443\u0439 \u0441\u0445\u0435\u043C\u0443 \u0441\u0435\u0442\u0438, \u0443\u043A\u0430\u0436\u0438 \u0430\u0434\u0440\u0435\u0441\u0430 \u0443\u0437\u043B\u043E\u0432 \u0438 \u043F\u0440\u043E\u0432\u0435\u0440\u044C \u0441\u0432\u044F\u0437\u044C \u043C\u0435\u0436\u0434\u0443 \u043D\u0438\u043C\u0438.",
    "\u0421\u0445\u0435\u043C\u0430 \u0441\u0435\u0442\u0438.pdf"
  );
  add(
    3,
    3,
    "14:00",
    "\u041D\u0435\u043C\u0435\u0446\u043A\u0430\u044F \u043A\u043B\u0430\u0441\u0441\u0438\u0447\u0435\u0441\u043A\u0430\u044F \u0444\u0438\u043B\u043E\u0441\u043E\u0444\u0438\u044F",
    1,
    "\u0421\u043E\u0441\u0442\u0430\u0432\u044C \u043A\u0440\u0430\u0442\u043A\u0438\u0439 \u043A\u043E\u043D\u0441\u043F\u0435\u043A\u0442 \u0438 \u0441\u0440\u0430\u0432\u043D\u0438 \u0432\u0437\u0433\u043B\u044F\u0434\u044B \u041A\u0430\u043D\u0442\u0430 \u0438 \u0413\u0435\u0433\u0435\u043B\u044F.",
    "\u0412\u043E\u043F\u0440\u043E\u0441\u044B \u043A \u0441\u0435\u043C\u0438\u043D\u0430\u0440\u0443.pdf"
  );
  add(
    0,
    3,
    "19:30",
    "\u0423\u0441\u0442\u0430\u043D\u043E\u0432\u043A\u0430 \u0443\u0434\u0430\u043B\u0451\u043D\u043D\u043E\u0433\u043E \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0435\u043D\u0438\u044F",
    2,
    "\u041D\u0430\u0441\u0442\u0440\u043E\u0439 \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0435\u043D\u0438\u0435 \u043D\u0430 \u0443\u0447\u0435\u0431\u043D\u043E\u043C \u0441\u0442\u0435\u043D\u0434\u0435 \u0438 \u043F\u0440\u0438\u043B\u043E\u0436\u0438 \u043E\u0442\u0447\u0451\u0442 \u043E \u0440\u0430\u0431\u043E\u0442\u0435."
  );
  add(
    1,
    3,
    "23:59",
    "\u041B\u0430\u0431\u043E\u0440\u0430\u0442\u043E\u0440\u043D\u0430\u044F \u0440\u0430\u0431\u043E\u0442\u0430 \u21162",
    0,
    "\u0421\u0432\u0435\u0440\u0441\u0442\u0430\u0439 \u0430\u0434\u0430\u043F\u0442\u0438\u0432\u043D\u0443\u044E \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0443 \u043F\u043E \u043C\u0430\u043A\u0435\u0442\u0443.",
    "\u041C\u0430\u043A\u0435\u0442.pdf"
  );
  add(
    5,
    4,
    "08:30",
    "\u041F\u0440\u0430\u043A\u0442\u0438\u0447\u0435\u0441\u043A\u0430\u044F \u21164. OpenSSL",
    3,
    "\u0418\u0437\u0443\u0447\u0438 \u043D\u0430\u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435 \u0441\u0435\u0440\u0442\u0438\u0444\u0438\u043A\u0430\u0442\u043E\u0432 \u0438 \u043E\u043F\u0438\u0448\u0438 \u0441\u0442\u0440\u0443\u043A\u0442\u0443\u0440\u0443 \u0443\u0447\u0435\u0431\u043D\u043E\u0433\u043E \u0441\u0435\u0440\u0442\u0438\u0444\u0438\u043A\u0430\u0442\u0430. \u041E\u0444\u043E\u0440\u043C\u0438 \u0440\u0435\u0437\u0443\u043B\u044C\u0442\u0430\u0442\u044B \u0432 \u043E\u0442\u0447\u0451\u0442\u0435.",
    "\u0417\u0430\u0434\u0430\u043D\u0438\u0435 OpenSSL.pdf"
  );
  add(
    2,
    4,
    "23:59",
    "\u0418\u0442\u043E\u0433\u043E\u0432\u043E\u0435 \u0442\u0435\u0441\u0442\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435",
    2,
    "\u041F\u043E\u0432\u0442\u043E\u0440\u0438 \u0442\u0435\u043C\u044B \u043C\u043E\u0434\u0443\u043B\u044F \u0438 \u043F\u0440\u043E\u0439\u0434\u0438 \u0438\u0442\u043E\u0433\u043E\u0432\u044B\u0439 \u0442\u0435\u0441\u0442."
  );
  add(
    4,
    5,
    "16:00",
    "\u0422\u043E\u043F\u043E\u043B\u043E\u0433\u0438\u0438 \u0441\u0435\u0442\u0435\u0439",
    1,
    "\u041F\u043E\u0434\u0433\u043E\u0442\u043E\u0432\u044C \u0442\u0430\u0431\u043B\u0438\u0446\u0443 \u0441\u0440\u0430\u0432\u043D\u0435\u043D\u0438\u044F \u0442\u0440\u0451\u0445 \u0442\u043E\u043F\u043E\u043B\u043E\u0433\u0438\u0439."
  );
  add(
    3,
    7,
    "14:30",
    "\u042D\u0441\u0441\u0435 \u043E \u0441\u0432\u043E\u0431\u043E\u0434\u0435 \u0432\u043E\u043B\u0438",
    2,
    "\u041F\u043E\u0434\u0433\u043E\u0442\u043E\u0432\u044C \u044D\u0441\u0441\u0435 \u043E\u0431\u044A\u0451\u043C\u043E\u043C \u0434\u043E \u0434\u0432\u0443\u0445 \u0441\u0442\u0440\u0430\u043D\u0438\u0446."
  );
  add(
    5,
    9,
    "18:00",
    "\u0417\u0430\u0449\u0438\u0442\u0430 \u0434\u0430\u043D\u043D\u044B\u0445",
    3,
    "\u041E\u043F\u0438\u0448\u0438 \u043F\u0440\u0438\u043D\u0446\u0438\u043F\u044B \u0440\u0430\u0437\u0433\u0440\u0430\u043D\u0438\u0447\u0435\u043D\u0438\u044F \u0434\u043E\u0441\u0442\u0443\u043F\u0430.",
    "\u0417\u0430\u0434\u0430\u043D\u0438\u0435.pdf"
  );
  add(
    1,
    null,
    "",
    "\u041F\u043E\u0440\u0442\u0444\u043E\u043B\u0438\u043E \u043F\u0440\u043E\u0435\u043A\u0442\u043E\u0432",
    0,
    "\u0421\u043E\u0431\u0435\u0440\u0438 \u043B\u0443\u0447\u0448\u0438\u0435 \u043F\u0440\u043E\u0435\u043A\u0442\u044B \u0437\u0430 \u0441\u0435\u043C\u0435\u0441\u0442\u0440."
  );
  add(0, null, "", "\u0420\u0435\u0444\u0430\u043A\u0442\u043E\u0440\u0438\u043D\u0433 \u043A\u043E\u0434\u0430", 0, "\u0423\u043F\u0440\u043E\u0441\u0442\u0438 \u0441\u0442\u0440\u0443\u043A\u0442\u0443\u0440\u0443 \u043C\u043E\u0434\u0443\u043B\u0435\u0439 \u043F\u0440\u043E\u0435\u043A\u0442\u0430.");
  return { tasks: tasks2, plans: plans2 };
}

// src/app.ts
var standalone = location.hostname.endsWith(".github.io") || location.search === "?demo";
var $ = (s) => document.querySelector(s);
var topbar = $("#top");
var bar = $("#bar");
var grid = $("#grid");
var pop = $("#popup");
var toast = $("#toast");
var dialog = document.querySelector("dialog");
var icon = (name) => `<svg class="icon" aria-hidden="true"><use href="./icons.svg#${name}"/></svg>`;
var esc = (v) => v.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
var today = /* @__PURE__ */ new Date();
var parse = (day) => /* @__PURE__ */ new Date(day + "T12:00:00");
var fmt = (d, opt) => d.toLocaleDateString("ru-RU", opt);
var hour = (s) => new Date(s).toLocaleTimeString("ru-RU", {
  hour: "2-digit",
  minute: "2-digit"
});
var short = (day) => fmt(parse(day), { day: "numeric", month: "short" }).replace(".", "");
var full = (s) => s ? fmt(new Date(s), { day: "numeric", month: "long", year: "numeric" }) + " \u0432 " + hour(s) : "\u0411\u0435\u0437 \u0441\u0440\u043E\u043A\u0430";
var months = "\u042F\u043D\u0432\u0430\u0440\u044C \u0424\u0435\u0432\u0440\u0430\u043B\u044C \u041C\u0430\u0440\u0442 \u0410\u043F\u0440\u0435\u043B\u044C \u041C\u0430\u0439 \u0418\u044E\u043D\u044C \u0418\u044E\u043B\u044C \u0410\u0432\u0433\u0443\u0441\u0442 \u0421\u0435\u043D\u0442\u044F\u0431\u0440\u044C \u041E\u043A\u0442\u044F\u0431\u0440\u044C \u041D\u043E\u044F\u0431\u0440\u044C \u0414\u0435\u043A\u0430\u0431\u0440\u044C".split(
  " "
);
var weekdays = "\u041F\u043D \u0412\u0442 \u0421\u0440 \u0427\u0442 \u041F\u0442 \u0421\u0431 \u0412\u0441".split(" ");
var priorities = ["\u0411\u0435\u0437 \u043E\u0442\u043C\u0435\u0442\u043A\u0438", "\u041D\u0438\u0437\u043A\u0430\u044F", "\u0421\u0440\u0435\u0434\u043D\u044F\u044F", "\u0412\u044B\u0441\u043E\u043A\u0430\u044F"];
var colors = [
  "\u041B\u0430\u0432\u0430\u043D\u0434\u043E\u0432\u044B\u0439",
  "\u041C\u044F\u0442\u043D\u044B\u0439",
  "\u041F\u0435\u0440\u0441\u0438\u043A\u043E\u0432\u044B\u0439",
  "\u0420\u043E\u0437\u043E\u0432\u044B\u0439",
  "\u0413\u043E\u043B\u0443\u0431\u043E\u0439",
  "\u041B\u0438\u043C\u043E\u043D\u043D\u044B\u0439",
  "\u0421\u0438\u0440\u0435\u043D\u0435\u0432\u044B\u0439",
  "\u0421\u0435\u0440\u044B\u0439"
];
var fieldNames = {
  course: "\u041D\u0430\u0437\u0432\u0430\u043D\u0438\u0435 \u043A\u0443\u0440\u0441\u0430",
  teacher: "\u041F\u0440\u0435\u043F\u043E\u0434\u0430\u0432\u0430\u0442\u0435\u043B\u044C",
  due: "\u0421\u0440\u043E\u043A \u0441\u0434\u0430\u0447\u0438",
  status: "\u0421\u0442\u0430\u0442\u0443\u0441 \u0441\u0434\u0430\u0447\u0438",
  files: "\u041C\u0430\u0442\u0435\u0440\u0438\u0430\u043B\u044B",
  mine: "\u041C\u043E\u0438 \u0432\u043B\u043E\u0436\u0435\u043D\u0438\u044F"
};
var defaults = {
  course: true,
  teacher: false,
  due: true,
  status: true,
  files: true,
  mine: false
};
var views = ["\u041D\u0435\u0434\u0435\u043B\u044F", "2 \u043D\u0435\u0434\u0435\u043B\u0438", "\u041C\u0435\u0441\u044F\u0446"];
function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem("praktiki:" + key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
}
function saveLocal(key, value) {
  localStorage.setItem("praktiki:" + key, JSON.stringify(value));
}
var fields = { ...defaults, ...read("fields", defaults) };
var view = read("view", 0);
var anchor = today;
var account = { enabled: false, signedIn: false, name: "" };
var tasks = [];
var plans = {};
var samples = {};
var course = "";
var status = "";
var priority = "";
var active = "";
var drag = "";
var loading = false;
var warning = "";
var saving = false;
var courses = [];
var byId = /* @__PURE__ */ new Map();
var demoKey = "demo:" + dateKey(monday(today));
var personal = (t) => t.id.startsWith("personal/");
var real = (t) => t.due ? dateKey(new Date(t.due)) : "";
var plan = (t) => plans[t.id] ?? samples[t.id] ?? { day: "", color: -1, priority: 0 };
var planned = (t) => plan(t).day || real(t);
var moved = (t) => planned(t) !== real(t);
var done = (t) => ["TURNED_IN", "RETURNED", "DONE"].includes(t.status);
function state(t) {
  if (personal(t) && done(t)) return "\u0412\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u043E";
  if (t.status === "RETURNED") return "\u0412\u043E\u0437\u0432\u0440\u0430\u0449\u0435\u043D\u043E";
  if (done(t)) return "\u0421\u0434\u0430\u043D\u043E";
  if (!t.status) return "\u041D\u0435\u0442 \u0434\u0430\u043D\u043D\u044B\u0445";
  if (t.due && new Date(t.due) < /* @__PURE__ */ new Date()) return "\u041F\u0440\u043E\u0441\u0440\u043E\u0447\u0435\u043D\u043E";
  return personal(t) ? "\u041D\u0435 \u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u043E" : "\u041D\u0435 \u0441\u0434\u0430\u043D\u043E";
}
function color(t) {
  const c = plan(t).color;
  return c < 0 ? courses.indexOf(t.id.split("/")[0]) % colors.length : c;
}
var timer = 0;
function message(s) {
  clearTimeout(timer);
  toast.textContent = s;
  toast.hidden = false;
  timer = window.setTimeout(() => toast.hidden = true, 3200);
}
var filter = (t) => (!course || t.course === course) && (!status || (status === "done" ? done(t) : !done(t))) && (!priority || String(plan(t).priority) === priority);
function dateRange() {
  if (view !== 2) return { start: monday(anchor), days: view === 0 ? 7 : 14 };
  const start2 = monday(new Date(anchor.getFullYear(), anchor.getMonth(), 1));
  const last = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
  return {
    start: start2,
    days: Math.ceil(
      (Math.round((last.getTime() - start2.getTime()) / 864e5) + 1) / 7
    ) * 7
  };
}
function navigate(n) {
  anchor = view === 2 ? new Date(anchor.getFullYear(), anchor.getMonth() + n, 1) : shift(anchor, (view + 1) * 7 * n);
  render();
}
function heading() {
  const { start: start2, days } = dateRange(), end = shift(start2, days - 1);
  if (view === 2 || start2.getMonth() === end.getMonth())
    return months[anchor.getMonth()] + " <span>" + anchor.getFullYear() + "</span>";
  return short(dateKey(start2)) + (start2.getFullYear() !== end.getFullYear() ? " " + start2.getFullYear() : "") + " \u2013 " + short(dateKey(end)) + " <span>" + end.getFullYear() + "</span>";
}
function card(t, ghost2 = false) {
  const p = plan(t), late = real(t) && planned(t) > real(t);
  const due = t.due ? (moved(t) && !ghost2 ? short(real(t)) + " \xB7 " : "") + hour(t.due) : "\u0411\u0435\u0437 \u0441\u0440\u043E\u043A\u0430";
  return `<button type="button" class="card c${color(t)} ${ghost2 ? "ghost" : ""}" data-id="${esc(t.id)}" draggable="${!ghost2}" ${ghost2 ? 'tabindex="-1" aria-hidden="true"' : ""}>
 <span class="subject">${personal(t) ? `<span class="personalMark" title="\u041B\u0438\u0447\u043D\u043E\u0435 \u0437\u0430\u0434\u0430\u043D\u0438\u0435">${icon("user-round")}</span>` : ""}${fields.course ? `<span>${esc(t.course)}</span>` : ""}<i class="dot p${p.priority}" title="${priorities[p.priority]}"></i></span>
 <b>${esc(t.title)}</b>
 ${fields.teacher ? `<small>${esc(t.teacher || "\u041F\u0440\u0435\u043F\u043E\u0434\u0430\u0432\u0430\u0442\u0435\u043B\u044C \u043D\u0435 \u0443\u043A\u0430\u0437\u0430\u043D")}</small>` : ""}
 <span class="meta">${fields.due ? `<span class="${late ? "late" : ""}">${icon("clock-3")}${due}</span>` : ""}
 ${fields.files && t.materials.length ? `<span title="\u041C\u0430\u0442\u0435\u0440\u0438\u0430\u043B\u044B">${icon("paperclip")}${t.materials.length}</span>` : ""}
 ${fields.mine ? `<span title="\u041C\u043E\u0438 \u0432\u043B\u043E\u0436\u0435\u043D\u0438\u044F">${icon("file-up")}${t.mine.length}</span>` : ""}
 ${fields.status ? `<span class="check" title="${state(t)}" aria-label="${state(t)}">${done(t) ? icon("circle-check") : state(t) === "\u041F\u0440\u043E\u0441\u0440\u043E\u0447\u0435\u043D\u043E" ? icon("circle-alert") : icon("circle")}</span>` : ""}</span>
 </button>`;
}
function render(scroll = false) {
  hideGhost();
  const unscheduled = tasks.filter((t) => !planned(t));
  topbar.innerHTML = `<div class="brand"><img src="./logo.svg" alt="">\u041F\u0440\u0430\u043A\u0442\u0438\u043A\u0438</div>
 <div class="right">
 <button class="primary create" data-action="create" title="\u0421\u043E\u0437\u0434\u0430\u0442\u044C \u0437\u0430\u0434\u0430\u043D\u0438\u0435" aria-label="\u0421\u043E\u0437\u0434\u0430\u0442\u044C \u0437\u0430\u0434\u0430\u043D\u0438\u0435">${icon("plus")}<span>\u0417\u0430\u0434\u0430\u043D\u0438\u0435</span></button>
 <button class="round search" title="\u041F\u043E\u0438\u0441\u043A \u0437\u0430\u0434\u0430\u043D\u0438\u0439 (/)" aria-label="\u041F\u043E\u0438\u0441\u043A \u0437\u0430\u0434\u0430\u043D\u0438\u0439" data-action="search">${icon("search")}</button>
 <button class="plain inbox" title="\u0411\u0435\u0437 \u0441\u0440\u043E\u043A\u0430" data-action="inbox">${icon("inbox")}\u0411\u0435\u0437 \u0441\u0440\u043E\u043A\u0430 <em>${unscheduled.length}</em></button>
 ${account.signedIn ? `<button class="round" data-action="reload" title="\u041E\u0431\u043D\u043E\u0432\u0438\u0442\u044C">${icon("refresh-cw")}</button>` : ""}
 ${account.enabled && !account.signedIn ? '<a class="primary login" href="/auth/google">\u0412\u043E\u0439\u0442\u0438 \u0447\u0435\u0440\u0435\u0437 Google</a>' : `<button class="profile" data-action="account"><span class="avatar">${account.signedIn ? esc(account.name.slice(0, 1)) : icon("user-round")}</span><span>${esc(account.signedIn ? account.name.split(" ")[0] || "\u041F\u0440\u043E\u0444\u0438\u043B\u044C" : "\u0414\u0435\u043C\u043E")}</span>${icon("chevron-down")}</button>`}</div>`;
  bar.innerHTML = `<div class="period"><h1>${heading()}</h1>
 <div class="arrows"><button data-action="prev" title="\u041D\u0430\u0437\u0430\u0434">${icon("chevron-left")}</button><button data-action="next" title="\u0412\u043F\u0435\u0440\u0451\u0434">${icon("chevron-right")}</button></div>
 <button class="pill" data-action="today">\u0421\u0435\u0433\u043E\u0434\u043D\u044F</button></div>
 <div class="tools">
 <div class="switch">${views.map((v, i) => `<button data-action="view" data-value="${i}" class="${view === i ? "on" : ""}">${v}</button>`).join("")}</div>
 <button class="pill course" data-action="courses">${icon("layers")}<span>${esc(course || "\u0412\u0441\u0435 \u043A\u0443\u0440\u0441\u044B")}</span>${icon("chevron-down")}</button>
 <button class="pill ${status || priority ? "selected" : ""}" data-action="filters" title="\u0424\u0438\u043B\u044C\u0442\u0440\u044B \u0438 \u0432\u0438\u0434 \u043A\u0430\u0440\u0442\u043E\u0447\u0435\u043A">${icon("sliders-horizontal")}<span>\u0424\u0438\u043B\u044C\u0442\u0440\u044B</span></button></div>`;
  const notice = $("#notice");
  notice.textContent = loading && !tasks.length ? "\u0417\u0430\u0433\u0440\u0443\u0436\u0430\u044E \u043A\u0443\u0440\u0441\u044B\u2026" : warning || (account.enabled && !account.signedIn ? "\u0421\u0435\u0439\u0447\u0430\u0441 \u043F\u043E\u043A\u0430\u0437\u0430\u043D\u044B \u043F\u0440\u0438\u043C\u0435\u0440\u044B. \u0412\u043E\u0439\u0434\u0438 \u0447\u0435\u0440\u0435\u0437 Google, \u0447\u0442\u043E\u0431\u044B \u0443\u0432\u0438\u0434\u0435\u0442\u044C \u0441\u0432\u043E\u0438 \u0437\u0430\u0434\u0430\u043D\u0438\u044F." : "");
  topbar.querySelector('[data-action="reload"]')?.classList.toggle("syncing", loading);
  const { start: start2, days } = dateRange();
  const selected = tasks.filter(filter).sort((a, b) => a.due.localeCompare(b.due));
  const map = /* @__PURE__ */ new Map();
  for (const t of selected) {
    const k = planned(t);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(t);
  }
  grid.className = "v" + view;
  const html = Array.from({ length: days }, (_, n) => {
    const d = shift(start2, n), key = dateKey(d), list = map.get(key) || [];
    return `<section data-day="${key}" class="${key === dateKey(today) ? "today" : ""} ${view === 2 && d.getMonth() !== anchor.getMonth() ? "outside" : ""}">
 <div class="date"><span>${weekdays[n % 7]}</span><strong>${d.getDate()}</strong></div>
 <div class="stack">${list.map((t) => card(t)).join("")}</div></section>`;
  }).join("");
  const page = grid.querySelector(".sheet:not(.parked)");
  if (drag && page?.querySelector(".dragging")) page.classList.add("parked");
  else page?.remove();
  grid.insertAdjacentHTML("beforeend", `<div class="sheet">${html}</div>`);
  $("footer").innerHTML = `<span>${icon("move")}\u0414\u043B\u044F \u0441\u043C\u0435\u043D\u044B \u043D\u0435\u0434\u0435\u043B\u0438 \u0437\u0430\u0434\u0435\u0440\u0436\u0438 \u043A\u0430\u0440\u0442\u043E\u0447\u043A\u0443 \u0443 \u043A\u0440\u0430\u044F \u043A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044F</span><div>${[3, 2, 1].map((i) => `<span><i class="dot p${i}"></i>${priorities[i]}</span>`).join("")}</div>`;
  if (scroll) {
    const el = grid.querySelector('[data-day="' + dateKey(anchor) + '"]') || grid.querySelector("section");
    grid.scrollLeft = el.offsetLeft - (innerWidth <= 640 ? 0 : (grid.clientWidth - el.clientWidth) / 2);
  }
}
function hideGhost() {
  grid.querySelector(".ghost")?.remove();
  grid.querySelector(".target")?.classList.remove("target");
  document.querySelector("#deadline")?.remove();
}
function ghost(t, el) {
  hideGhost();
  if (!t.due || !moved(t)) return;
  const target = grid.querySelector(`[data-day="${real(t)}"]`);
  if (target) {
    target.classList.add("target");
    target.querySelector(".stack").insertAdjacentHTML("beforeend", card(t, true));
    const box = target.querySelector(".ghost").getBoundingClientRect();
    const bounds = grid.getBoundingClientRect();
    if (box.left >= bounds.left && box.right <= bounds.right && box.bottom < innerHeight)
      return;
  }
  const rect = el.getBoundingClientRect();
  const tip = document.createElement("span");
  tip.id = "deadline";
  tip.textContent = "\u0421\u0434\u0430\u0442\u044C \u0434\u043E " + full(t.due);
  document.body.append(tip);
  tip.style.top = Math.max(0, rect.top - 44) + "px";
  tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, rect.left)) + "px";
}
var edge = 0;
var edgeTimer = 0;
function armEdge(dir) {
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
    const { start: start2, days } = dateRange();
    message(
      short(dateKey(start2)) + " \u2013 " + short(dateKey(shift(start2, days - 1)))
    );
  }, 680);
}
function endDrag() {
  armEdge(0);
  drag = "";
  queueMicrotask(flushImport);
  grid.querySelector(".parked")?.remove();
  grid.querySelectorAll(".over,.dragging").forEach((el) => el.classList.remove("over", "dragging"));
}
var closest = (e, s) => e.target.closest(s);
grid.ondragstart = (e) => {
  const el = closest(e, ".card");
  if (!el || saving) {
    e.preventDefault();
    return;
  }
  hideGhost();
  drag = el.dataset.id;
  e.dataTransfer.setData("text/plain", drag);
  e.dataTransfer.effectAllowed = "move";
  el.classList.add("dragging");
};
grid.ondragenter = grid.ondragover = (e) => {
  if (!drag) return;
  e.preventDefault();
  const b = grid.getBoundingClientRect();
  const width = Math.min(60, b.width * 0.095);
  const left = e.clientX - b.left < width && grid.scrollLeft <= 1;
  const right = b.right - e.clientX < width && grid.scrollLeft + grid.clientWidth >= grid.scrollWidth - 1;
  armEdge(left ? -1 : right ? 1 : 0);
  grid.querySelector(".over")?.classList.remove("over");
  closest(e, "section")?.classList.add("over");
};
grid.ondragleave = (e) => {
  if (!grid.contains(e.relatedTarget)) {
    armEdge(0);
    grid.querySelector(".over")?.classList.remove("over");
  }
};
grid.ondragend = endDrag;
grid.ondrop = (e) => {
  e.preventDefault();
  const t = byId.get(drag), day = closest(e, "section")?.dataset.day;
  endDrag();
  if (t && day && day !== planned(t)) void update(t, { ...plan(t), day });
};
function preview(e) {
  const el = closest(e, ".card:not(.ghost)");
  if (el && !drag && !dialog.open && !(e instanceof PointerEvent && e.pointerType === "touch"))
    ghost(byId.get(el.dataset.id), el);
}
grid.addEventListener("pointerover", preview);
grid.addEventListener("focusin", preview);
grid.addEventListener("pointerleave", hideGhost);
grid.addEventListener("focusout", hideGhost);
grid.addEventListener("pointerout", (e) => {
  if (closest(e, ".card") && !closest(e, ".card")?.contains(e.relatedTarget))
    hideGhost();
});
function popup(el, body) {
  pop.innerHTML = body;
  pop.hidden = false;
  const box = el.getBoundingClientRect();
  pop.style.top = box.bottom + 8 + "px";
  pop.style.left = Math.max(
    8,
    Math.min(innerWidth - pop.offsetWidth - 8, box.right - pop.offsetWidth)
  ) + "px";
  pop.style.maxHeight = Math.max(140, innerHeight - box.bottom - 22) + "px";
}
function options(el) {
  popup(
    el,
    `<h3>\u0424\u0438\u043B\u044C\u0442\u0440\u044B</h3>
 <label>\u0421\u0434\u0430\u0447\u0430<select id="status">${["\u0412\u0441\u0435", "\u041D\u0435 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043E", "\u0417\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043E"].map((v, i) => choice(["", "open", "done"][i], v, status)).join("")}</select></label>
 <label>\u0412\u0430\u0436\u043D\u043E\u0441\u0442\u044C<select id="priority">${choice("", "\u041B\u044E\u0431\u0430\u044F", priority)}${priorities.map((v, i) => choice(String(i), v, priority)).join("")}</select></label>
 <hr><h3>\u041D\u0430 \u043A\u0430\u0440\u0442\u043E\u0447\u043A\u0435</h3>
 ${Object.keys(fieldNames).map((k) => `<label>${fieldNames[k]}<input type="checkbox" data-field="${k}" ${fields[k] ? "checked" : ""}></label>`).join("")}
 <button class="pill" data-action="reset">\u0421\u0431\u0440\u043E\u0441\u0438\u0442\u044C</button>`
  );
}
var choice = (value, title, current) => `<option value="${value}" ${current === value ? "selected" : ""}>${title}</option>`;
pop.onchange = (e) => {
  const input = e.target;
  if (input.dataset.field) {
    fields[input.dataset.field] = input.checked;
    saveLocal("fields", fields);
  } else if (input.id === "status") status = input.value;
  else priority = input.value;
  render();
};
function modal(title, html) {
  hideGhost();
  dialog.innerHTML = `<div class="dialogHead"><h2 id="modal-title">${esc(title)}</h2><button class="round" data-action="close" title="\u0417\u0430\u043A\u0440\u044B\u0442\u044C">${icon("x")}</button></div>${html}`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function link(url) {
  try {
    return new URL(url).protocol === "https:" ? esc(url) : "";
  } catch {
    return "";
  }
}
function resources(items) {
  return items.map(
    (f) => link(f.url) ? `<a class="resource" target="_blank" rel="noopener noreferrer" href="${link(f.url)}">${icon("paperclip")}${esc(f.title)}${icon("arrow-up-right")}</a>` : `<span class="resource">${icon("paperclip")}${esc(f.title)}${account.signedIn ? "" : " \xB7 \u043F\u0440\u0438\u043C\u0435\u0440"}</span>`
  ).join("");
}
function findTasks(inbox) {
  const items = tasks.filter((t) => !inbox || !planned(t)).sort(
    (a, b) => Number(done(a)) - Number(done(b)) || (planned(a) || "z").localeCompare(planned(b) || "z")
  );
  const search = taskSearch(items);
  modal(
    inbox ? "\u0411\u0435\u0437 \u0441\u0440\u043E\u043A\u0430" : "\u041F\u043E\u0438\u0441\u043A \u0437\u0430\u0434\u0430\u043D\u0438\u0439",
    `
 <label class="searchBox">${icon("search")}<input type="search" id="query" aria-label="\u041F\u043E\u0438\u0441\u043A" placeholder="\u041D\u0430\u0437\u0432\u0430\u043D\u0438\u0435, \u043A\u0443\u0440\u0441 \u0438\u043B\u0438 \u043F\u0440\u0435\u043F\u043E\u0434\u0430\u0432\u0430\u0442\u0435\u043B\u044C" autocomplete="off"></label>
 <p class="counter" role="status"></p><div class="results"></div>`
  );
  const input = $("#query");
  const list = $(".results");
  function show() {
    const matches = search(input.value);
    $(".counter").textContent = matches.length ? "\u041D\u0430\u0439\u0434\u0435\u043D\u043E " + matches.length + " \u0438\u0437 " + items.length : !items.length && inbox ? "\u0412\u0441\u0435 \u0437\u0430\u0434\u0430\u043D\u0438\u044F \u0440\u0430\u0441\u043F\u0440\u0435\u0434\u0435\u043B\u0435\u043D\u044B" : "\u041D\u0438\u0447\u0435\u0433\u043E \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u043E";
    list.innerHTML = matches.map((t) => {
      const day = planned(t);
      return `<button class="result" data-id="${esc(t.id)}"><span class="tag c${color(t)}">${esc(t.course)}</span>
       <b>${esc(t.title)}</b><small>${day ? "\u0412 \u043F\u043B\u0430\u043D\u0435 " + short(day) : "\u0411\u0435\u0437 \u0441\u0440\u043E\u043A\u0430"} \xB7 ${state(t)}</small></button>`;
    }).join("");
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
function detail(t) {
  if (personal(t)) return editor(t);
  active = t.id;
  const p = plan(t);
  modal(
    t.title,
    `<div class="details">
 <div class="tag c${color(t)}">${esc(t.course)}</div>
 <p>${esc(t.teacher || "\u0418\u043C\u044F \u043F\u0440\u0435\u043F\u043E\u0434\u0430\u0432\u0430\u0442\u0435\u043B\u044F \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u043E")}</p>
 <dl><dt>\u0417\u0430\u0434\u0430\u043D\u043E</dt><dd>${full(t.created)}</dd>
 <dt>\u0421\u0434\u0430\u0442\u044C \u0434\u043E</dt><dd>${full(t.due)}</dd>
 <dt>\u0421\u0442\u0430\u0442\u0443\u0441</dt><dd>${state(t)}</dd></dl>
 <p class="desc">${esc(t.desc || "\u041D\u0435\u0442 \u043E\u043F\u0438\u0441\u0430\u043D\u0438\u044F")}</p>
 ${t.materials.length ? "<h3>\u041C\u0430\u0442\u0435\u0440\u0438\u0430\u043B\u044B \u043F\u0440\u0435\u043F\u043E\u0434\u0430\u0432\u0430\u0442\u0435\u043B\u044F</h3>" + resources(t.materials) : ""}
 <h3>\u041C\u043E\u0438 \u0432\u043B\u043E\u0436\u0435\u043D\u0438\u044F</h3>${resources(t.mine) || "<p>\u041D\u0438\u0447\u0435\u0433\u043E \u043D\u0435 \u043F\u0440\u0438\u043A\u0440\u0435\u043F\u043B\u0435\u043D\u043E</p>"}
 <hr><h3>\u041B\u0438\u0447\u043D\u044B\u0439 \u043F\u043B\u0430\u043D</h3>
 <label>\u0414\u0435\u043D\u044C \u0440\u0430\u0431\u043E\u0442\u044B<input id="day" type="date" min="0001-01-01" max="9999-12-31" value="${planned(t)}"></label>
 <button class="text" data-action="original">${t.due ? "\u0412\u0435\u0440\u043D\u0443\u0442\u044C \u043D\u0430 \u0441\u0440\u043E\u043A \u0441\u0434\u0430\u0447\u0438" : "\u0423\u0431\u0440\u0430\u0442\u044C \u0438\u0437 \u043F\u043B\u0430\u043D\u0430"}</button>
 <div id="late"></div>
 <label>\u0412\u0430\u0436\u043D\u043E\u0441\u0442\u044C<select id="rank">${priorities.map((v, i) => choice(String(i), v, String(p.priority))).join("")}</select></label>
 <div class="colors">${colors.map((v, i) => `<button class="c${i} ${color(t) === i ? "picked" : ""}" title="${v}" data-action="paint" data-value="${i}">${icon("check")}</button>`).join("")}</div>
 <div id="saveError" role="alert"></div>
 <div class="actions">${link(t.url) ? `<a class="pill" target="_blank" rel="noopener noreferrer" href="${link(t.url)}">\u041F\u0435\u0440\u0435\u0439\u0442\u0438 \u0432 Classroom ${icon("external-link")}</a>` : "<span>\u0414\u0435\u043C\u043E \xB7 \u0434\u0430\u043D\u043D\u044B\u0435 \u0434\u043B\u044F \u043F\u0440\u0438\u043C\u0435\u0440\u0430</span>"}
 <button class="primary" data-action="save">\u0421\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C</button></div></div>`
  );
  $("#day").oninput = checkLate;
  checkLate();
}
var dayInput = () => $("#day");
function checkLate() {
  const due = real(byId.get(active));
  $("#late").textContent = due && dayInput().value > due ? "\u041F\u043B\u0430\u043D\u0438\u0440\u0443\u0435\u0448\u044C \u0440\u0430\u0431\u043E\u0442\u0443 \u043F\u043E\u0441\u043B\u0435 \u0441\u0440\u043E\u043A\u0430 \u0441\u0434\u0430\u0447\u0438" : "";
}
function editor(t) {
  active = t?.id || "";
  const p = t ? plan(t) : { day: "", priority: Number(priority || 0), color: 0 };
  const due = t ? real(t) : dateKey(anchor);
  const courses2 = [...new Set(tasks.map((x) => x.course))];
  const selected = t ? color(t) : 0;
  modal(
    t ? "\u041B\u0438\u0447\u043D\u043E\u0435 \u0437\u0430\u0434\u0430\u043D\u0438\u0435" : "\u041D\u043E\u0432\u043E\u0435 \u0437\u0430\u0434\u0430\u043D\u0438\u0435",
    `
 <form id="personal">
 <p>${account.signedIn ? "\u0422\u043E\u043B\u044C\u043A\u043E \u0432 \u0442\u0432\u043E\u0451\u043C \u043A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u0435. \u0412 Classroom \u043D\u0435 \u043E\u0442\u043F\u0440\u0430\u0432\u043B\u044F\u0435\u0442\u0441\u044F." : "\u0414\u0435\u043C\u043E \xB7 \u0441\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u0441\u044F \u0442\u043E\u043B\u044C\u043A\u043E \u0432 \u044D\u0442\u043E\u043C \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0435."}</p>
 <label>\u041D\u0430\u0437\u0432\u0430\u043D\u0438\u0435<input name="title" maxlength="200" required placeholder="\u041D\u0430\u043F\u0440\u0438\u043C\u0435\u0440, \u043B\u0430\u0431\u043E\u0440\u0430\u0442\u043E\u0440\u043D\u0430\u044F \u2116 9" value="${esc(t?.title || "")}"></label>
 <div class="pair">
 <label>\u041A\u0443\u0440\u0441<input name="course" maxlength="200" list="courses" placeholder="\u041B\u0438\u0447\u043D\u043E\u0435" value="${esc(t?.course ?? course)}"></label>
 <datalist id="courses">${courses2.map((c) => `<option value="${esc(c)}"></option>`).join("")}</datalist>
 <label>\u041F\u0440\u0435\u043F\u043E\u0434\u0430\u0432\u0430\u0442\u0435\u043B\u044C<input name="teacher" maxlength="200" placeholder="\u0418\u043C\u044F \u0438 \u0444\u0430\u043C\u0438\u043B\u0438\u044F" value="${esc(t?.teacher || "")}"></label>
 </div>
 <label>\u041E\u043F\u0438\u0441\u0430\u043D\u0438\u0435<textarea name="desc" maxlength="10000" rows="3" placeholder="\u0427\u0442\u043E \u043D\u0443\u0436\u043D\u043E \u0441\u0434\u0435\u043B\u0430\u0442\u044C?">${esc(t?.desc || "")}</textarea></label>
 <div class="pair"><label>\u0421\u0434\u0430\u0442\u044C \u0434\u043E<input name="due" type="date" min="0001-01-01" max="9999-12-31" value="${due}"></label>
 <label>\u0412\u0440\u0435\u043C\u044F<input name="time" type="time" value="${t?.due ? hour(t.due) : "23:59"}"></label></div>
 <div class="pair"><label>\u0414\u0435\u043D\u044C \u0440\u0430\u0431\u043E\u0442\u044B<input id="day" name="day" type="date" min="0001-01-01" max="9999-12-31" value="${p.day}"></label>
 <label>\u0412\u0430\u0436\u043D\u043E\u0441\u0442\u044C<select name="rank">${priorities.map((v, i) => choice(String(i), v, String(p.priority))).join("")}</select></label></div>
 <small id="hint"></small>
 <div class="colors">${colors.map((v, i) => `<button type="button" class="c${i} ${selected === i ? "picked" : ""}" title="${v}" data-action="paint" data-value="${i}">${icon("check")}</button>`).join("")}</div>
 <label class="completed"><input type="checkbox" name="done" ${t && done(t) ? "checked" : ""}>\u0412\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u043E</label>
 <div id="saveError" role="alert"></div>
 <div class="actions">${t ? '<button type="button" class="remove" data-action="remove">\u0423\u0434\u0430\u043B\u0438\u0442\u044C</button>' : '<button type="button" class="pill" data-action="close">\u041E\u0442\u043C\u0435\u043D\u0430</button>'}
 <button class="primary" type="submit">${t ? "\u0421\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C" : "\u0421\u043E\u0437\u0434\u0430\u0442\u044C"}</button></div>
 </form>`
  );
  const form = $("#personal");
  const field = (name) => form.elements.namedItem(name);
  function hint() {
    const d = field("due").value, day = field("day").value;
    field("time").disabled = !d;
    $("#hint").textContent = day && d && day > d ? "\u0414\u0435\u043D\u044C \u0440\u0430\u0431\u043E\u0442\u044B \u043F\u043E\u0437\u0436\u0435 \u0441\u0440\u043E\u043A\u0430 \u0441\u0434\u0430\u0447\u0438" : !day ? d ? "\u0411\u0435\u0437 \u0434\u043D\u044F \u0440\u0430\u0431\u043E\u0442\u044B \u0437\u0430\u0434\u0430\u043D\u0438\u0435 \u043F\u043E\u044F\u0432\u0438\u0442\u0441\u044F \u0432 \u0434\u0435\u043D\u044C \u0441\u0434\u0430\u0447\u0438." : "\u0411\u0435\u0437 \u043E\u0431\u0435\u0438\u0445 \u0434\u0430\u0442 \u0437\u0430\u0434\u0430\u043D\u0438\u0435 \u043F\u043E\u043F\u0430\u0434\u0451\u0442 \u0432 \xAB\u0411\u0435\u0437 \u0441\u0440\u043E\u043A\u0430\xBB." : "";
  }
  form.oninput = hint;
  hint();
  field("title").focus();
  form.onsubmit = (e) => {
    e.preventDefault();
    const date = field("due").value;
    const item = {
      id: t?.id || "personal/" + crypto.randomUUID(),
      title: field("title").value.trim(),
      course: field("course").value.trim() || "\u041B\u0438\u0447\u043D\u043E\u0435",
      desc: field("desc").value.trim(),
      teacher: field("teacher").value.trim(),
      due: date ? (/* @__PURE__ */ new Date(date + "T" + (field("time").value || "23:59"))).toISOString() : "",
      created: t?.created || (/* @__PURE__ */ new Date()).toISOString(),
      status: field("done").checked ? "DONE" : "CREATED",
      materials: [],
      mine: [],
      url: ""
    };
    if (!item.title) {
      $("#saveError").textContent = "\u0423\u043A\u0430\u0436\u0438 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u0435 \u0437\u0430\u0434\u0430\u043D\u0438\u044F";
      return;
    }
    void update(
      item,
      {
        priority: Number(field("rank").value),
        color: Number($(".picked").dataset.value),
        day: dayInput().value
      },
      true
    );
  };
}
async function saveOwn(t, p, remove) {
  const own = tasks.filter((x) => personal(x) && x.id !== t.id);
  if (account.signedIn) {
    const { title, course: course2, teacher, desc, due, status: status2 } = t;
    const res = await fetch("/api/" + t.id, {
      method: remove ? "DELETE" : "PUT",
      headers: { "Content-Type": "application/json" },
      body: remove ? void 0 : JSON.stringify({
        task: { title, course: course2, teacher, desc, due, status: status2 },
        plan: p
      })
    });
    if (!res.ok)
      throw Error(
        res.status === 401 ? "\u0421\u0435\u0430\u043D\u0441 \u0437\u0430\u0432\u0435\u0440\u0448\u0451\u043D. \u0412\u043E\u0439\u0434\u0438 \u0441\u043D\u043E\u0432\u0430." : "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0441\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C \u0437\u0430\u0434\u0430\u043D\u0438\u0435"
      );
    if (!remove) t.created = (await res.json()).created;
  }
  if (!remove) own.push(t);
  if (!account.signedIn)
    saveLocal(
      "personal",
      own.map((task) => ({ task, plan: task.id === t.id ? p : plan(task) }))
    );
  tasks = [...tasks.filter((x) => !personal(x)), ...own];
  index();
}
async function update(t, p, fromDialog = false, remove = false) {
  if (saving) return;
  saving = true;
  if (p.day === real(t)) p.day = "";
  const next = { ...plans, [t.id]: p };
  const old = byId.has(t.id) ? planned(byId.get(t.id)) : "";
  if (remove) delete next[t.id];
  try {
    if (personal(t)) await saveOwn(t, p, remove);
    else if (account.signedIn) {
      const res = await fetch(
        "/api/plan/" + t.id.split("/").map(encodeURIComponent).join("/"),
        {
          method: "PUT",
          body: JSON.stringify(p),
          headers: { "Content-Type": "application/json" }
        }
      );
      if (!res.ok)
        throw Error(
          res.status === 401 ? "\u0421\u0435\u0430\u043D\u0441 \u0437\u0430\u0432\u0435\u0440\u0448\u0451\u043D. \u0412\u043E\u0439\u0434\u0438 \u0441\u043D\u043E\u0432\u0430." : "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0441\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C \u043F\u043B\u0430\u043D"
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
      remove ? "\u0417\u0430\u0434\u0430\u043D\u0438\u0435 \u0443\u0434\u0430\u043B\u0435\u043D\u043E" : personal(t) && !planned(t) ? "\u0421\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u043E \u0432 \xAB\u0411\u0435\u0437 \u0441\u0440\u043E\u043A\u0430\xBB" : real(t) && planned(t) > real(t) ? "\u0414\u0430\u0442\u0430 \u0432 \u043F\u043B\u0430\u043D\u0435 \u043F\u043E\u0437\u0436\u0435 \u0441\u0440\u043E\u043A\u0430 \u0441\u0434\u0430\u0447\u0438" : old === planned(t) ? "\u0418\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u044B" : planned(t) ? "\u0417\u0430\u043F\u043B\u0430\u043D\u0438\u0440\u043E\u0432\u0430\u043D\u043E \u043D\u0430 " + short(planned(t)) : "\u0423\u0431\u0440\u0430\u043D\u043E \u0438\u0437 \u043F\u043B\u0430\u043D\u0430"
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0441\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C \u043F\u043B\u0430\u043D";
    if (dialog.open && dialog.querySelector("#saveError"))
      $("#saveError").textContent = msg;
    else message(msg);
  } finally {
    saving = false;
    flushImport();
  }
}
function accountMenu(el) {
  popup(
    el,
    account.signedIn ? `<h3>${esc(account.name)}</h3><a href="/auth/google">\u0412\u043E\u0439\u0442\u0438 \u0441\u043D\u043E\u0432\u0430</a><button data-action="logout">\u0412\u044B\u0439\u0442\u0438</button>` : `<h3>\u0414\u0435\u043C\u043E\u0440\u0435\u0436\u0438\u043C</h3><p>\u0417\u0434\u0435\u0441\u044C \u043F\u0440\u0438\u043C\u0435\u0440\u044B \u0437\u0430\u0434\u0430\u043D\u0438\u0439. \u0418\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F \u0445\u0440\u0430\u043D\u044F\u0442\u0441\u044F \u0432 \u044D\u0442\u043E\u043C \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0435.</p>${standalone ? '<a class="pill" href="https://github.com/dyrachoq/praktiki" target="_blank" rel="noopener noreferrer">\u0418\u0441\u0445\u043E\u0434\u043D\u044B\u0439 \u043A\u043E\u0434 \u043D\u0430 GitHub</a>' : account.enabled ? '<a href="/auth/google" class="primary">\u0412\u043E\u0439\u0442\u0438 \u0447\u0435\u0440\u0435\u0437 Google</a>' : '<button class="pill" data-action="setup">\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0438\u0442\u044C Google</button>'}`
  );
}
document.addEventListener("click", async (e) => {
  const el = closest(e, "[data-action],.card,.result");
  if (!pop.contains(e.target) || el) pop.hidden = true;
  if (!el) return;
  if (el.dataset.id) {
    detail(byId.get(el.dataset.id));
    return;
  }
  const value = el.dataset.value;
  switch (el.dataset.action) {
    case "create":
      editor();
      break;
    case "remove": {
      const t = byId.get(active);
      if (t && personal(t) && confirm("\u0423\u0434\u0430\u043B\u0438\u0442\u044C \u0437\u0430\u0434\u0430\u043D\u0438\u0435 \xAB" + t.title + "\xBB?"))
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
        "\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0435\u043D\u0438\u0435 Google",
        "<p>\u0421\u0435\u0439\u0447\u0430\u0441 \u0437\u0430\u043F\u0443\u0449\u0435\u043D\u0430 \u0434\u0435\u043C\u043E\u0432\u0435\u0440\u0441\u0438\u044F. \u0414\u043B\u044F \u0432\u0445\u043E\u0434\u0430 \u043D\u0443\u0436\u043D\u044B \u043A\u043B\u0438\u0435\u043D\u0442 Google OAuth \u0438 \u0431\u0430\u0437\u0430 PostgreSQL.</p><p>\u0412 \u043F\u0430\u043F\u043A\u0435 \u043F\u0440\u043E\u0435\u043A\u0442\u0430 \u043E\u0442\u043A\u0440\u043E\u0439 docs/setup.md \u0438 \u0441\u043B\u0435\u0434\u0443\u0439 \u0438\u043D\u0441\u0442\u0440\u0443\u043A\u0446\u0438\u0438. \u041F\u043E\u0441\u043B\u0435 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 \u043F\u0435\u0440\u0435\u0437\u0430\u043F\u0443\u0441\u0442\u0438 \u0441\u0435\u0440\u0432\u0435\u0440.</p>"
      );
      break;
    case "courses": {
      const items = ["", ...new Set(tasks.map((t) => t.course))];
      popup(
        el,
        items.map(
          (name) => `<button data-action="course" data-value="${esc(name)}">${esc(name || "\u0412\u0441\u0435 \u043A\u0443\u0440\u0441\u044B")}${course === name ? icon("check") : ""}</button>`
        ).join("")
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
      dayInput().value = real(byId.get(active));
      checkLate();
      break;
    case "paint":
      dialog.querySelector(".picked")?.classList.remove("picked");
      el.classList.add("picked");
      break;
    case "save": {
      if (!dayInput().reportValidity()) return;
      const t = byId.get(active);
      const chosen = Number($(".picked").dataset.value);
      await update(
        t,
        {
          day: dayInput().value,
          priority: Number($("#rank").value),
          color: chosen === color(t) ? plan(t).color : chosen
        },
        true
      );
      break;
    }
    case "reload":
      await sync();
      break;
    case "logout": {
      const r = await fetch("/api/logout", { method: "POST" });
      if (r.ok) location.replace("/");
      else message("\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0432\u044B\u0439\u0442\u0438");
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
var pending;
function paintImport() {
  if (drag || saving || dialog.open) return;
  if (pending) {
    tasks = [...tasks.filter(personal), ...pending];
    pending = void 0;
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
          res.status === 401 ? "\u0421\u0435\u0430\u043D\u0441 \u0438\u0441\u0442\u0451\u043A. \u0412\u043E\u0439\u0434\u0438 \u0441\u043D\u043E\u0432\u0430 \u0447\u0435\u0440\u0435\u0437 \u043F\u0440\u043E\u0444\u0438\u043B\u044C." : "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0437\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044C \u043B\u0438\u0447\u043D\u044B\u0439 \u043F\u043B\u0430\u043D. \u041E\u0431\u043D\u043E\u0432\u0438 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0443."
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
      throw Error("\u0421\u0435\u0430\u043D\u0441 \u0438\u0441\u0442\u0451\u043A. \u0412\u043E\u0439\u0434\u0438 \u0441\u043D\u043E\u0432\u0430 \u0447\u0435\u0440\u0435\u0437 \u043F\u0440\u043E\u0444\u0438\u043B\u044C.");
    if (!r.ok || !r.body) throw Error("\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043E\u0431\u043D\u043E\u0432\u0438\u0442\u044C Classroom.");
    const imported = [];
    let last = 0;
    for await (const batch of readCourses(r.body)) {
      imported.push(...batch);
      if (!cached && imported.length && (!last || performance.now() - last > 200)) {
        pending = imported;
        paintImport();
        last = performance.now();
      }
    }
    pending = imported;
    if (!initial) message("\u0417\u0430\u0434\u0430\u043D\u0438\u044F \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u044B");
  } catch (e) {
    warning = e instanceof Error ? e.message : "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043E\u0431\u043D\u043E\u0432\u0438\u0442\u044C \u0437\u0430\u0434\u0430\u043D\u0438\u044F";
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
      warning = "\u0421\u0435\u0440\u0432\u0435\u0440 \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D. \u041F\u043E\u043A\u0430\u0437\u0430\u043D\u044B \u043F\u0440\u0438\u043C\u0435\u0440\u044B.";
    }
  if (account.signedIn) return sync(true);
  const d = demo(today);
  tasks = d.tasks;
  samples = d.plans;
  plans = read(demoKey, {});
  for (const entry of read("personal", [])) {
    tasks.push(entry.task);
    plans[entry.task.id] = entry.plan;
  }
  if (location.search.includes("error=")) {
    warning = "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0432\u043E\u0439\u0442\u0438 \u0447\u0435\u0440\u0435\u0437 Google. \u041F\u0440\u043E\u0432\u0435\u0440\u044C \u0434\u043E\u0441\u0442\u0443\u043F \u043A \u043F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u044E. \u041F\u043E\u043A\u0430\u0437\u0430\u043D\u044B \u043F\u0440\u0438\u043C\u0435\u0440\u044B.";
    history.replaceState(null, "", "/");
  }
  index();
  render(true);
}
void start();
