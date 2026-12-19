const $ = (s) => document.querySelector(s),
  stage = $("#stage"),
  page = $("#page"),
  overlay = $("#overlay"),
  screenEl = $("#screen"),
  clock = $("#clock"),
  device = $("#device");
const exportedIcons = {
  back: ["back", 10, 23], right: ["chevron", 6, 12],
  search: ["search", 24, 24], filter: ["market-filter", 24, 24],
  clip: ["chat-clip", 24, 24], pic: ["camera-gallery", 28, 28],
  flip: ["camera-flip", 28, 28], plus: ["map-plus", 20, 20],
  minus: ["map-minus", 20, 20],
};
const art = (name, width, height = width) =>
  '<img alt="" src="img/figma/' + name + '.svg" width="' + width + '" height="' + height + '">';
const icon = (name) => art(...exportedIcons[name]);
const imageAssets = {
  car: "figma/falcon", street: "figma/bridge", hall: "figma/city-hall",
  man: "figma/player", mayor: "figma/mayor", wallpaper: "figma/wallpaper",
  shirt: "figma/shirt", watch: "figma/watch", quest: "figma/quest",
  blue: "figma/vehicle-blue", green: "figma/vehicle-green",
};
const img = (k, c = "", st = "") =>
    '<img alt="" class="' + c + '" style="' + st + '" src="img/' + (imageAssets[k] || k) + '.png">',
  esc = (x) =>
    String(x)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;"),
  money = (x) => "$" + Number(x).toLocaleString("en-US");
let actions = [],
  stack = [],
  current = "home",
  arg = 0,
  editCb,
  modal = false,
  delayId;
function tap(fn) {
  let i = actions.push(fn) - 1;
  return ' data-act="' + i + '" ';
}
const B = (txt, fn, cls = "", st = "", aria = "") =>
    '<button type="button" ' +
    (fn ? tap(fn) : "disabled") +
    ' class="' +
    cls +
    '" style="' +
    st +
    '" ' +
    (aria ? 'aria-label="' + aria + '"' : "") +
    ">" +
    txt +
    "</button>",
  btn = (t, fn, second = false) =>
    B(t, fn, "btn" + (second ? " secondary" : "")),
  link = (t, fn) => B(t + icon("right", 10), fn, "link"),
  circle = (k, fn, c = "") => B(icon(k), fn, "circle " + c, "", k),
  backBtn = () => B(icon("back"), back, "circle back-command", "", "Назад"),
  nav = (t, r = "") => "<nav>" + backBtn() + t + r + "</nav>",
  heading = (t, more = "") =>
    '<div class="row"><h1>' + t + "</h1>" + more + "</div>",
  body = (x, st = "") => '<div class="body" style="' + st + '">' + x + "</div>",
  scroll = (x) => '<div class="scroll">' + x + "</div>",
  empty = (t) => '<div class="empty">' + t + "</div>";
function emptyScreen(symbol, title, text, action = "", width = 70, height = width) {
  return '<div class="screen-empty">' + art(symbol, width, height) +
    '<div><h2>' + title + '</h2><p>' + text + '</p></div>' + action + '</div>';
}
function line(a, t, d, fn, r = icon("right", 12)) {
  return B(
    a +
      '<span class="fill"><b>' +
      t +
      "</b>" +
      (d ? "<small>" + d + "</small>" : "") +
      "</span>" +
      r,
    fn,
    "line",
  );
}
function tabs(names, active, fn) {
  return (
    '<div class="tabs">' +
    names.map((x, i) => B(x, () => fn(i), i === active ? "on" : "")).join("") +
    "</div>"
  );
}

let activePointer = null,
  vehicleCall = null,
  closingSheet = false,
  backAfterSheet = false,
  focusReturn = null;
function go(screen, data = 0) {

  if (screen === "sell") amount = null;
  if (screen === "vehicle") vehicleCall = null;
  const previous = current;
  const source = activePointer;
  if (previous === "home") {
    const index = Number(source?.dataset.app);
    originApp = Number.isInteger(index)
      ? { index, rect: normalizedRect(source.getBoundingClientRect()) }
      : null;
  }
  if (screen === "viewer" && source?.classList.contains("photo"))
    originPhoto = {index:data};
  stack.push([current, arg, page.querySelector(".scroll")?.scrollTop || 0]);
  current = screen;
  arg = data;
  render("in", previous, source, source ? normalizedRect(source.getBoundingClientRect()) : null);
}
function back() {
  if (gameplayVisible) return showPhone();
  if (deferNavigation(back)) return;
  if (editCb) return endEdit(false);
  if (closingSheet) {
    backAfterSheet = true;
    return;
  }
  if (modal) return closeSheet();
  if (current === "home") return;
  const previous = current;
  const last = stack.pop() || ["home", 0, 0];
  [current, arg] = last;
  render("back", previous, null, null, last[2]);
}
function home(skipMotion = false) {
  if (gameplayVisible) return showPhone();
  if (deferNavigation(() => home(skipMotion))) return;
  endEdit(false);
  const previous = current;
  stack = [];
  current = "home";
  arg = 0;
  render(skipMotion ? null : "back", previous);
}
function closeSheet(instant = false) {
  if (!modal) return;
  clearTimeout(delayId);
  if (closingSheet && !instant) return;
  closingSheet = true;
  const panel = overlay.firstElementChild;
  const reset = () => {
    if (overlay.firstElementChild !== panel) return;
    const hadKeyboardFocus = panel.contains(document.activeElement);
    overlay.replaceChildren();
    overlay.getAnimations().forEach(animation => animation.cancel());
    page.inert = false;
    clock.inert = false;
    document.querySelector("#indicator").inert = false;
    modal = false;
    closingSheet = false;
    const target = focusReturn?.isConnected ? focusReturn : null;
    focusReturn = null;
    const goBack = !instant && backAfterSheet;
    backAfterSheet = false;
    refreshFocus(target);
    if (hadKeyboardFocus && !goBack) target?.focus({preventScroll:true});
    if (goBack) back();
  };
  if (instant) reset();
  else modalMotion(false, panel).then(reset);
}
function sheet(markup, gap = 24, kind = "") {
  const opening = !modal;
  const previousName = opening ? "" : focusName(focused);
  if (opening) focusReturn = activePointer || focused;
  closingSheet = false;
  modal = true;
  page.inert = true;
  clock.inert = true;
  document.querySelector("#indicator").inert = true;
  const panel = overlay.firstElementChild || document.createElement("div");
  const height = panel.offsetHeight;
  panel.getAnimations().filter(animation => animation.id === "sheet-size").forEach(animation => animation.cancel());
  panel.className = "sheet " + kind;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.style.gap = gap + "px";
  panel.innerHTML = markup;
  if (opening) {
    overlay.append(panel);
    modalMotion(true, panel);
  } else resizeModal(panel, height);
  refreshFocus(null, previousName);
}
function notice(title, description) {
  sheet('<div class="center stack"><h2>' + title + '</h2><p class="muted">' +
    description + "</p></div>" + btn("Понятно", closeSheet));
}
function render(method, previous, sourceButton, sourceRect, scrollTop) {
  const previousName = method ? "" : focusName(focused);
  const previousVisual =
    method && previous !== current
      ? previous === "home"
        ? page.querySelector(".home")?.cloneNode(true)
        : page.cloneNode(true)
      : null;
  if (previousVisual) {
    previousVisual.removeAttribute("id");
    if (!previousVisual.matches(".home")) previousVisual.classList.add("view-snapshot");
    previousVisual.classList.remove("transition-view");
    previousVisual.querySelector(".window-color")?.remove();
    const oldScroll = page.querySelector(".scroll");
    const clonedScroll = previousVisual.querySelector(".scroll");
    if (clonedScroll && oldScroll) {
      previousVisual.dataset.scroll = oldScroll.scrollTop;
    }
    previousVisual
      .querySelectorAll(".game-focus")
      .forEach((el) => el.classList.remove("game-focus", "pad-focus-anchor"));
  }
  closeSheet(true);
  clearTimeout(delayId);
  actions = [];
  page.style.zIndex = "";
  page.style.backgroundColor = "";
  page.dataset.view = current;
  page.innerHTML = views[current](arg);
  const hasStatusBack = ["alerts", "chats", "market", "estate", "catalog", "contacts", "task", "tasks", "garage", "mail", "published"].includes(current);
  clock.hidden = !!page.querySelector("nav .circle") || current === "home";
  clock.classList.toggle("status-back", hasStatusBack);
  clock.innerHTML = hasStatusBack ? "10:25" : icon("back", 23);
  screenEl.classList.toggle("has-status-back", hasStatusBack);
  clock.onclick = back;
  if (page.querySelector("[data-search-item], [data-search-empty]")) updateSearch(current);
  if (current === "chat") {
    const thread = $(".threads");
    thread.scrollTop = thread.scrollHeight;
  }
  if (scrollTop != null) {
    const list = page.querySelector(".scroll");
    if (list) list.scrollTop = scrollTop;
  }
  const previousApp = current === "home" && method
    ? page.querySelector('[data-app="' + (originApp?.index ?? 0) + '"]')
    : null;
  if (previousApp && (originApp || !alerts)) refreshFocus(previousApp);
  transitionPage(previous, method, previousVisual, sourceButton, sourceRect);
  if (
    previous === "home" &&
    method &&
    mode === "pad" &&
    !reducedMotion.matches
  ) {
    const epoch = navEpoch;
    noFocusForNavigation();
    setTimeout(() => {
      if (navEpoch === epoch && !focused) refreshFocus();
    }, 430);
  } else refreshFocus(previousApp && (originApp || !alerts) ? previousApp : null, previousName);
  if (current === "map") attachMapGestures();
}
stage.addEventListener("click", (event) => {
  const button = event.target.closest("[data-act]");
  if (button) {
    const invoke = () => {
      if (!button.isConnected || button.closest("[inert]") ||
          closingSheet || (modal && !overlay.contains(button)) ||
          (current === "alerts" && !alerts)) return;
      activePointer = button;
      try {
        actions[Number(button.dataset.act)]?.();
      } finally {
        activePointer = null;
      }
    };
    if (!deferNavigation(invoke)) invoke();
    return;
  }
  if (event.target === overlay) closeSheet();
});
let sy = 0;
screenEl.addEventListener(
  "touchstart",
  (event) => {
    sy = event.touches[0].clientY;
  },
  { passive: true },
);
screenEl.addEventListener(
  "touchend",
  (event) => {
    if (
      sy > stage.getBoundingClientRect().bottom - 35 &&
      sy - event.changedTouches[0].clientY > 45 &&
      !editCb
    )
      home();
  },
  { passive: true },
);

const edit = document.createElement("form");
edit.id = "edit";
edit.innerHTML =
  '<input autocomplete="off" aria-label="Ввод"><button class="btn" style="width:auto;padding:0 12px;height:36px">Готово</button>';
screenEl.append(edit);
const input = edit.firstElementChild;
function askMessage(send) {
  editCb = send;
  document.body.classList.add("typing");
  input.inputMode = "text";
  input.enterKeyHint = "send";
  input.placeholder = "Сообщение";
  const target = activePointer || focused;
  if (target) {
    const rect = normalizedRect(target.getBoundingClientRect());
    edit.style.setProperty("--edit-top", Math.max(50, Math.min(742, rect.y)) + "px");
  }
  edit.dataset.kind = "message";
  input.value = "";
  edit.lastElementChild.setAttribute("aria-label", "Отправить");
  edit.lastElementChild.innerHTML = art("send-message", 24);
  stage.classList.add("typing");
  layout();
  input.focus({ preventScroll: true });
}
function endEdit(save) {
  if (!editCb) return;
  let fn = editCb;
  editCb = null;
  let v = input.value.trim();
  input.blur();
  stage.classList.remove("typing");
  document.body.classList.remove("typing", "keyboard");
  layout();
  if (save) fn(v);
  refreshFocus();
}
edit.onsubmit = (e) => {
  e.preventDefault();
  endEdit(true);
};
edit.lastElementChild.onpointerdown = (e) => {
  e.preventDefault();
  endEdit(true);
};
input.onblur = () =>
  setTimeout(() => {
    if (editCb && document.activeElement !== input) endEdit(false);
  }, 150);

function layout() {
  if (gameplayVisible) return layoutGameplay();
  const view = visualViewport;
  const w = Math.min(
    view?.width || innerWidth,
    document.documentElement.clientWidth,
  );
  const h = view?.height || innerHeight;
  const keyboard = (view?.scale || 1) < 1.05 && h < innerHeight - 80;
  const heightForPhone = keyboard
    ? editCb ? Math.max(h - 12, Math.min(w * 1.6, 650)) : h - 12
    : h - 56;
  document.body.classList.toggle("keyboard", keyboard);
  const width = Math.min(
    w - 16,
    (heightForPhone * 415) / 848,
    450,
  );
  const scale = width / 415;
  const phoneHeight = 848 * scale;
  const top = keyboard ? h - phoneHeight - 8 : (h - phoneHeight + 42) / 2;
  stage.style.cssText =
    "width:" +
    width +
    "px;height:" +
    phoneHeight +
    "px;left:" +
    ((view?.offsetLeft || 0) + (w - width) / 2) +
    "px;top:" +
    ((view?.offsetTop || 0) + top) +
    "px;--s:" +
    scale +
    ";--bezel:" +
    20 * scale +
    "px;--cap:" +
    18 * scale +
    "px;--radius:" +
    34 * scale +
    "px";
}
window.addEventListener("resize", layout);
visualViewport?.addEventListener("resize", layout);
visualViewport?.addEventListener("scroll", layout);

const apps = [
    "chats",
    "contacts",
    "tasks",
    "map",
    "garage",
    "market",
    "mail",
    "estate",
    "camera",
  ],
  names = [
    "Сообщения",
    "Контакты",
    "Задания",
    "Карта",
    "Гараж",
    "Маркет",
    "Почта",
    "Недвижимость",
    "Камера",
  ];
let alerts = true,
  unread = new Set([0, 1]),
  mailRead = new Set(),
  messages = {},
  activeTask = -1,
  completed = [],
  route = -1,
  zoom = 1,
  selected = -1,
  front = false,
  photos = ["street", "hall", "wallpaper", "photo2", "photo3"];
const people = [
    "Alex_Gamer",
    "NoobSlayer99",
    "PixelQueen",
    "Мэр",
    "ShadowNinja",
    "CraftyCat",
    "DragonMaster",
    "StarPlayer",
    "RobloxMaster",
    "Nickname",
    "PixelNinjaX",
    "ShadowCrafter",
    "EpicBuilder24",
    "TurboGamerZ",
    "LaserWolf77",
    "StealthMage",
  ],
  previews = [
    "Привет! Ты в игре?",
    "Добавь меня в друзья!",
    "Крутая победа сегодня!",
    "Встретимся в мэрии",
    "Предлагаю в зомби-апокалипсис",
    "Ты видел новый скин?",
    "У меня классный секретный проход",
    "Вызов принят, готов к битве!",
    "Спасибо за помощь в квесте!",
    "Привет!",
  ];
const avatar = (i) => img(i === 3 ? "mayor" : "man", i === 3 ? "avatar mayor" : "avatar"),
  dot = '<i class="dot"></i>',
  views = {};

const appColors = [
  "#0FA000", "#7749CA", "#BE3584", "#3696B9", "#3571C0",
  "#CA9136", "#33C4C9", "#33B895", "#949CAE",
];
const appSymbol = (i, size = 48) => art("app-symbol" + i, size);
const appTile = (symbol, color, size = 52) =>
  '<span class="app-tile" style="--app-color:' + color + ';width:' + size + 'px;height:' + size + 'px">' + symbol + '</span>';
const keyGlyph = (symbol) => {
  const name = {"×":"cross","△":"triangle","□":"square"}[symbol];
  return '<span class="pad-key pad-only" aria-hidden="true">' + art(name, symbol === "×" ? 24 : 20) + "</span>";
};
views.home = () =>
  '<div class="home">' +
  body(
    B(
      appTile(art("bell-symbol", 32), "#CD4B8D") +
        '<span class="fill">Уведомления<small>' +
        (alerts ? "4 новых уведомления" : "Нет новых") +
        "</small></span>" +
        keyGlyph("×"),
      () => go("alerts"),
      "notice" + (alerts ? "" : " quiet-notice"),
    ),
  ) +
  '<div class="apps">' +
  apps
    .map((app, i) =>
      B(
        appTile(appSymbol(i), appColors[i], 72),
        () => {
          if (app === "map") openMap(route);
          else go(app);
        },
        "app",
        "--app-color:" + appColors[i],
        names[i],
      ).replace("<button", '<button data-app="' + i + '"'),
    )
    .join("") +
  '</div><div class="pad-caption pad-only" hidden><span></span>' +
  keyGlyph("×") +
  "</div></div>";
views.alerts = () => {
  const card = (picture, title, preview, screen, data = 0, accent = "") =>
    B(picture + '<span class="fill">' + title + '<small>' + preview +
      '</small></span>' + (screen === "task" ? '<span class="pad-key pad-only">' + art("alert-cross", 24) + "</span>" : ""),
      () => go(screen, data), "notice " + accent);
  return '<div class="home">' + body(
    heading("Уведомления", alerts ? B(
      '<span class="pad-key pad-only">' + art("alert-triangle",20) + '</span>Очистить',
      async () => {
        if (!alerts) return;
        alerts = false;
        await fadeHomeAlerts();
        if (current === "alerts") home();
      },
      "link clear-alerts",
    ) : "") +
    (alerts ?
      '<span class="alert-section">Новые</span><div class="alert-group">' +
      card(appTile(art("alert-task", 32), appColors[2]), "Новое задание", "Деловая встреча", "task", 0, "rose") +
      card(avatar(0), "Alex_Gamer", "Отправил вам сообщение", "chat", 0) +
      card(avatar(3), "Мэр", "Встретимся в мэрии", "chat", 3) +
      '</div><span class="alert-section">Ранее</span><div class="alert-group">' +
      card(appTile(art("alert-garage", 32), appColors[4]), "Гараж", "Машина подана", "garage") +
      '</div>' : empty("Нет новых уведомлений")),
  ) + '</div>';
};

const search = {};
function find(key) {
  return '<label class="search search-field">' + icon("search") +
    '<input type="search" data-search="' + key + '" value="' +
    esc(search[key] || "") + '" placeholder="Поиск" aria-label="Поиск" autocomplete="off"></label>';
}
const searchItem = (button, label) =>
  button.replace("<button", '<button data-search-item="' + esc(label) + '"');
const searchEmpty = (label) => '<div class="empty" data-search-empty hidden>' + label + "</div>";
function updateSearch(key, resetScroll = false) {
  const query = (search[key] || "").trim().toLocaleLowerCase("ru");
  let found = false;
  const previousVisible = new Set();
  for (const item of page.querySelectorAll("[data-search-item]")) {
    item.hidden = !item.dataset.searchItem.toLocaleLowerCase("ru").includes(query);
    item.classList.toggle("search-divider", !item.hidden && previousVisible.has(item.parentElement));
    if (!item.hidden) {
      previousVisible.add(item.parentElement);
      found = true;
    }
  }
  for (const group of page.querySelectorAll("[data-search-group]"))
    group.hidden = !group.querySelector("[data-search-item]:not([hidden])");
  const noResults = page.querySelector("[data-search-empty]");
  if (noResults) noResults.hidden = found;
  if (resetScroll) {
    const scroll = page.querySelector(".scroll");
    if (scroll) scroll.scrollTop = 0;
  }
}
page.addEventListener("input", (event) => {
  const input = event.target;
  const key = input.dataset.search;
  if (!key) return;
  search[key] = input.value;
  updateSearch(key, true);
});
views.chats = (tab) => {
  const rows = people
    .map((name, i) => {
      if ((i > 9 && !messages[i]?.length) || (tab === 1 && i === 3) || (tab === 2 && i !== 3)) return "";
      return line(
        avatar(i),
        name + (i === 3 ? ' <span class="npc">NPC</span>' : ""),
        esc(messages[i]?.at(-1) || previews[i] || ""),
        () => go("chat", i),
        unread.has(i) ? dot : "",
      );
    }).join("");
  return body(heading("Сообщения") + tabs(["Все", "Игроки", "NPC"], tab, i => {
    arg = i;
    render();
  }) + scroll(rows || empty("Нет чатов")));
};
views.contacts = () => {
  const online = new Set([0, 10, 11, 12]);
  const group = (title, indices) =>
    '<section class="contact-group" data-search-group><h2>' + title + '</h2>' +
    indices.map(i => searchItem(line(
      avatar(i) + (online.has(i) ? '<i class="online" aria-label="В сети"></i>' : ""),
      people[i], "", () => go("contact", i), "",
    ), people[i])).join("") + "</section>";
  return body(heading("Контакты") + find("contacts") + scroll(
    group("Друзья", [0, 1]) +
    group("Другие игроки", [10, 11, 12, 13, 14, 15, 2, 4, 5, 6, 7, 8, 9]) +
    group("NPC", [3]) +
    searchEmpty("Ничего не найдено"),
  ));
};
const chatBlocked = (i) => i === 1;
const chatRestriction = () =>
  '<p class="chat-restriction">' + art("chat-lock", 16) + 'Этому игроку нельзя написать</p>';
views.contact = (i) => {
  const mayor = i === 3;
  const write = () => go("chat", i);
  const map = () => openMap(4);
  const actions = mayor
    ? btn(art("mayor-write", 24) + "Написать", write, true) +
      '<div class="contact-task"><small>Активные задания</small>' + taskLink() + '</div>'
    : chatBlocked(i)
      ? btn(art("map-black", 24) + "На карте", map, true) + chatRestriction()
      : '<div class="pair">' +
        B(art("profile-write", 24) + "Написать", write, "big") +
        B(art("profile-map", 24) + "На карте", map, "big") + "</div>";
  return body(nav("") +
    '<div class="contact-identity' + (mayor ? " contact-mayor" : "") + '">' +
      img(mayor ? "mayor" : "man", "avatar") +
      '<h1>' + people[i] + '</h1></div><div class="contact-actions">' + actions + '</div>');
};
const sampleThread = () => '<div class="message-group">' + bubble("Wow") +
  bubble("10 minutes is exactly the amount of time it takes me to walk to the fridge and back. Works for me 😅") +
  "</div>" + bubble("Works for me", true);
const bubble = (t, out = false) =>
  '<div class="bubble ' + (out ? "out" : "") + '">' + t + "</div>";
function taskLink() {
  return B('<span class="task-accent"></span><span class="fill">Доставка документов</span>' +
    icon("right"), () => go("task", 1), "task-link");
}
function locationCard(i) {
  return '<div class="bubble geo"><small>Метка на карте</small><b>' +
    places[i][0] +
    "</b>" + B(
      (i === 0 ? '<span class="geo-basic">' + art("chat-map-pin-small", 33.33, 39.2) + "</span>" : "") +
      (i === 0 || i === 1 ? '<span class="geo-pin">' + art(i === 0 ? "chat-pin" : "mayor-map-pin", 90, 99) + "</span>" : art("pin-" + mapPins[i], 32, 38)) +
        '<span class="geo-label">Поставить метку' + keyGlyph("×") + '</span>',
      () => openMap(i), "location" + (i === 1 ? " mayor-geotag" : i === 0 ? " player-geotag" : ""), "", "Поставить метку",
    ) + "</div>";
}
let accepted = false,
  declined = false;
views.chat = (i) => {
  unread.delete(i);
  let feed =
    i === 3
      ? bubble("Привет, появилось новое задание для тебя!") +
        '<div class="bubble quest-message"><small>Задание</small>' + taskLink() + '</div>' +
        bubble("Справишься?") +
        (accepted
          ? bubble("Возьму задание", true) +
            bubble("Отлично, жду тебя") +
            locationCard(1)
          : declined
            ? bubble("Не сейчас", true)
            : "")
      : i === 0
        ? sampleThread() + sampleThread() + sampleThread() + locationCard(0)
        : previews[i] ? bubble(previews[i]) : "";
  return body(
    nav(
      B(
        avatar(i) + '<span class="profile-label">' + people[i] + icon("right", 10) + "</span>",
        () => go("contact", i),
        "chat-profile",
      ),
    ) +
      '<div class="threads scroll">' +
      feed +
      (messages[i] || [])
        .map((t) =>
          t === "Моя геопозиция · Центр"
            ? locationCard(4)
            : bubble(esc(t), true),
        )
        .join("") +
      "</div>" +
      (chatBlocked(i) ? chatRestriction()
        : i === 3 && !accepted && !declined
        ? '<div class="quick-replies">' +
          B("Не сейчас", () => {
            declined = true;
            render();
          }, "quick-reply") +
          B("Возьму задание", () => {
            accepted = true;
            activeTask = 1;
            render();
          }, "quick-reply") + "</div>"
        : i === 3 && accepted ? ""
        : '<div class="row compose">' +
          circle("clip", () =>
            sheet(
              btn("Отправить геопозицию", () => {
                (messages[i] ??= []).push("Моя геопозиция · Центр");
                render();
              }) + btn("Отмена", closeSheet, true),
            ),
          ) +
          B(
            '<span class="fill">Написать сообщение</span>',
            () =>
              askMessage(v => {
                if (v) (messages[i] ??= []).push(v);
                render();
              }),
            "search fill",
          ) +
          "</div>"),
  );
};

const places = [
  ["Магазин одежды", "shirt", "#f6b2f5", "FlowSea"],
  ["Мэрия", "city", "#86ddff", "Мэрия"],
  ["Больница", "hospital", "#ffd3cc", "Больница"],
  ["АЗС", "gas", "#f2d49d", "АЗС №13"],
  ["Активное задание", "target", "#ec7fb5", "Точка назначения"],
  ["Дом", "home", "#80e4bb", "Палм-стрит"],
  ["Автосалон", "car", "#adc4fe", "Автосалон"],
];
const coords = [
  [175.04, 417.68], [126.54, 353.08], [118.97, 433.62], [200.4, 528.85],
  [199.51, 344.62], [83, 586], [75.81, 512.39],
];
const mapPins = ["shirt", "city", "hospital", "gas", "task", null, "car"];
const mapLabels = [
  ["СЕВЕРНЫЙ БЕРЕГ", 45.15, 196.85], ["КОРАЛ-ПАРК", 15.49, 349.93],
  ["ЦЕНТР", 108.36, 368.62], ["ПАЛМ-СТРИТ", 74.07, 567.98],
  ["КОРАЛЛОВЫЙ ЗАЛИВ", 231.84, 358.83],
];
function openMap(i) {
  selected = i;
  zoom = 1;
  mapOffset = [0, 0];
  go("map");
}
views.map = () => {
  const closeMap = selected === 0;
  const near = !closeMap && zoom > 1;
  const mapImage = closeMap ? "coral-map-close" : near ? "coral-map-near" : "coral-map";
  const player = closeMap ? [110.28, 501.04] : near ? [100.38, 494.16] : [146.12, 450.5];
  const closeCoords = [[187.5,412],[58.01,237.64],[37.81,452.67],null,[252.84,215.07],null,null];
  const nearCoords = [[164.73,417.74],[56.82,274.66],[39.99,453.85],[221.16,665.71],[219.18,255.85],[83,586],null];
  const positions = closeMap ? closeCoords : near ? nearCoords : coords;
  const labels = closeMap ? [["ЦЕНТР",66.64,198.11],["КОРАЛ-ПАРК",12,343.05],["ПРИМОРСКИЙ БУЛЬВАР",145.01,591.34]]
    : near ? [["ЦЕНТР",99.71,224.88],["ПРИМОРСКИЙ БУЛЬВАР",128.97,577.32],["ЗАЛИВ",314.54,306.06]] : mapLabels;
  const p = places[selected];
  const r = route === selected && selected >= 0;
  const xy = positions[selected] || coords[selected];
  const position = "translate(" + mapOffset[0] + "px," + mapOffset[1] + "px)";
  let path = r && closeMap ? '<div class="map-route-art">' + art("route-shirt", 450, 974.4) + "</div>" : r
    ? '<svg width="100%" height="100%" viewBox="0 0 375 812" preserveAspectRatio="none" style="position:absolute;inset:0"><path d="M' +
      player.join(" ") + " V" +
      (xy[1] + 6) +
      " H" +
      xy[0] +
      '" fill="none" stroke="' +
      p[2] +
      '" stroke-width="4" stroke-linejoin="round"/></svg>'
    : "";
  return (
    '<div class="mapcanvas">' +
    B(
      "",
      () => {
        if (!mapDragging) {
          selected = -1;
          render();
        }
      },
      "cover map-hit-area",
      "transform:" + position + ";background-image:url(img/figma/" + mapImage + ".svg)",
      "Карта",
    ) +
    '<div class="map-features" style="transform:' + position + '">' +
    labels.map(([label, x, y]) => '<span style="left:' + x + 'px;top:' + y + 'px">' + label + '</span>').join("") +
    path +
    '<i class="map-position" style="left:' + player[0] + 'px;top:' + player[1] + 'px"></i>' +
    places
      .map(([name, ic, col], i) => {
        if (!positions[i]) return "";
        const [x,y] = positions[i];
        if (i === 5 && selected !== 5) return "";
        return B(
          closeMap && i === 0 ? art("pin-shirt-big", 127.5, 139.97) :
          mapPins[i] ? art("pin-" + mapPins[i] + (closeMap ? "-close" : ""), i === 0 ? 32 : 26, i === 0 ? 38 : 31) : art("estate-house", 20),
          () => {
            selected = i;
            render();
          },
          closeMap && i === 0 ? "map-pin large-pin" : mapPins[i] ? "map-pin" : "pin",
          "left:" + x + "px;top:" + y + "px;scale:" +
            (i === selected && !closeMap ? 1.55 : 1) + (mapPins[i] ? "" : ";background:" + col),
          name,
        );
      })
      .join("") +
    '</div></div><div class="map-fade"></div><span class="map-north">' +
    art("map-north", 20) + '</span><div style="position:absolute;top:63px;width:calc(100% - 48px);left:24px">' +
    nav("Карта") +
    '</div><div class="col map-zoom" style="bottom:' + (p ? 196 : 24) + 'px">' +
    circle("plus", closeMap || near ? null : () => {
      zoom = 2.2;
      mapOffset = [0, 0];
      render();
    }, near || closeMap ? "unavailable" : "") +
    circle("minus", near || (closeMap && route !== selected) ? () => {
      if (closeMap) selected = -1;
      zoom = 1;
      mapOffset = [0, 0];
      render();
    } : null, !near && (!closeMap || route === selected) ? "unavailable" : "") +
    "</div>" +
    (p
      ? '<div class="sheet" style="position:absolute;bottom:0"><div class="row"><div><h2>' +
        (r ? p[0] : p[3]) +
        "</h2>" +
        (!r && p[3] !== p[0] ? "<small>" + p[0] + "</small>" : "") +
        "</div>" +
        (r ? '<b class="route-distance">' + routeDistance(route) + " м</b>" : "") +
        "</div>" +
        (r
          ? '<div class="pair">' +
            btn("Убрать телефон", hidePhone) +
            btn(
              "Отменить",
              () => {
                route = -1;
                selected = -1;
                render();
              },
              true,
            ) +
            "</div>"
          : btn("Построить маршрут", () => {
              route = selected;
              render();
            })) +
        "</div>"
      : "")
  );
};

let mapOffset = [0, 0],
  mapDragging = false;
function attachMapGestures() {
  const canvas = page.querySelector(".mapcanvas");
  let press = null,
    initial = null;
  canvas.addEventListener("pointerdown", (e) => {
    press = [e.clientX, e.clientY];
    initial = mapOffset.slice();
    mapDragging = false;
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!press) return;
    const dx = e.clientX - press[0],
      dy = e.clientY - press[1];
    if (!mapDragging && Math.hypot(dx, dy) < 8) return;
    mapDragging = true;
    canvas.setPointerCapture(e.pointerId);
    const scale = canvas.clientWidth / canvas.getBoundingClientRect().width;
    const limit = zoom > 1 ? 160 : 38;
    mapOffset = [dx, dy].map((delta, i) =>
      Math.max(-limit, Math.min(limit, initial[i] + delta * scale)),
    );
    for (const child of canvas.children)
      child.style.transform = "translate(" + mapOffset[0] + "px," + mapOffset[1] + "px)";
  });
  const end = () => {
    press = null;
    setTimeout(() => {
      mapDragging = false;
    }, 120);
  };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const next = e.deltaY < 0 ? 2.2 : 1;
      if (selected === 0 || zoom === next) return;
      zoom = next;
      mapOffset = [0, 0];
      render();
    },
    { passive: false },
  );
}
function hidePhone() {
  showGameplay(true);
}
let tasks = [
  [
    "Встреча с мэром",
    "Явитесь в мэрию",
    "Добро пожаловать в наш город! Нам нужно обсудить с вами ряд важных вопросов. Жду вас в мэрии!",
    2500,
    1,
  ],
  [
    "Доставка документов",
    "Забрать документы",
    "Забери документы в мэрии и доставь их в центр города.",
    1500,
    1,
  ],
  [
    "PixelQueen",
    "Победи всех соперников в арене",
    "Отправляйся на арену в центре города.",
    1200,
    4,
  ],
  [
    "ShadowNinja",
    "Выжить в режиме зомби-апокалипсиса",
    "Доберись до больницы и найди аптечку.",
    3000,
    2,
  ],
];
views.tasks = (a) =>
  body(
    heading("Задания") +
      tabs(["Доступные", "Активные", "Завершены"], a, (i) => {
        arg = i;
        render();
      }) +
      scroll(
        tasks
          .map(([t, d], i) =>
            (i !== 1 || accepted) &&
            (completed.includes(i) ? 2 : i === activeTask ? 1 : 0) === a
              ? line(
                  img("quest", "quest-avatar"),
                  t,
                  d,
                  () => go("task", i),
                  i === 0 ? dot : "",
                )
              : "",
          )
          .join("") || empty("Нет заданий"),
      ),
  );
views.task = (i) => {
  const [title, goal, description, reward, location] = tasks[i];
  return '<div class="task-hero">' +
    img("hall", "task-cover") + img("mayor", "task-mayor") +
    '</div><div class="task-panel sheet"><div class="task-copy"><h1>' +
    title + '</h1><p>' + description +
    '</p></div><div class="row task-goal">' + art("task-target", 24) +
    '<div class="fill"><span>Текущая цель</span>' + goal + '</div></div>' +
    btn(art("map-black", 24) + "Построить путь на карте", () => {
      route = location;
      openMap(location);
    }, true) +
    '<div class="fill"></div><div class="task-reward"><span>Награда за выполнение</span>' +
    '<b>' + reward.toLocaleString("en-US") + '$</b></div>' +
    btn(activeTask === i ? "Не отслеживать" : "Отслеживать", () => {
      activeTask = activeTask === i ? -1 : i;
      render();
    }) + '</div>';
};
const cars = [
  ["Falcon GT", "car"],
  ["Falcon GT", "blue"],
  ["Falcon GT", "green", "unavailable"],
];
let activeCar = 0;
const carStatus = (index) => cars[index]?.[2] === "unavailable" ? "unavailable" :
  index === activeCar ? "active" : "available";
const carStatusText = {active:"Активный",unavailable:"Недоступен",available:"Доступен"};
const carCount = new Intl.PluralRules("ru");
views.garage = () => {
  const count = cars.length;
  const unit = { one: "автомобиль", few: "автомобиля", many: "автомобилей" }[carCount.select(count)];
  return body(
    '<header class="garage-heading"><h1>Гараж</h1>' +
    (count ? "<small>" + count + " " + unit + "</small>" : "") + "</header>" +
    scroll(cars.map(([name, pic], i) => {
      const status = carStatus(i);
      return B(
        img(pic, "garage-car") + '<span class="row"><span>' + name +
        '</span><small class="car-status ' + status + '">' + carStatusText[status] + "</small></span>",
        () => go("vehicle", i), "line garage-row",
      );
    }).join("")) +
    (!count ? emptyScreen("garage-empty", "У тебя пока нет автомобилей",
      "Купи автомобиль в автосалоне, чтобы он появился в гараже", "", 112, 72) : ""),
  );
};
views.vehicle = (i) => {
  const car = cars[i];
  const [name, pic] = car;
  const status = carStatus(i);
  const request = () => {
    if (carStatus(i) !== "available" || vehicleCall === "loading") return;
    vehicleCall = "loading";
    render();
    delayId = setTimeout(() => {
      const delayed = car[2] === "retry";
      if (delayed) car[2] = "available";
      vehicleCall = delayed ? "error" : "ready";
      if (!delayed) activeCar = i;
      render();
    }, 750);
  };
  const labels = {
    loading: art("spinner", 24) + "Вызываем",
    ready: art("vehicle-check", 24) + "Машина подана",
    active: art("vehicle-check", 24) + "Автомобиль уже активен",
    unavailable: "Автомобиль недоступен",
  };
  const notes = {
    ready: "Автомобиль ожидает тебя поблизости",
    error: "Рядом нет подходящего места для подачи автомобиля",
  };
  const result = vehicleCall || status;
  const call = result in labels
    ? '<div class="btn vehicle-' + result + '" role="status">' + labels[result] + '</div>'
    : btn(result === "error" ? "Повторить вызов" : art("vehicle-wheel", 24) + "Вызвать", request, true);
  const theme = pic === "blue" ? "blue" : "neutral";
  return body(nav("") +
    '<div class="vehicle-summary" data-paint="' + theme + '">' + img(pic, "vehicle-art") +
    '<h1 class="center">' + name + '</h1></div>' +
    call + (notes[result] ? '<p class="center muted vehicle-note">' + notes[result] + "</p>" : ""));
};
const lots = [
  ...Array.from({ length: 5 }, () => ["Falcon GT", "car", 25000]),
  ["Comet S", "blue", 18500],
  ["Oversize", "shirt", 320],
  ["Roflex", "watch", 25000, false],
  ["Roflex", "watch", 25000],
  ["Falcon GT", "green", 84000],
].map(([t, p, v, seller = true], i) => ({
  t,
  p,
  v,
  seller,
  cat: ["watch", "shirt"].includes(p) ? 2 : 1,
  unavailable: i === 4,
}));
let balance = 26500,
  inventory = [
    { ...lots.find(x => x.p === "shirt"), v: 25000, listed: true },
    { ...lots[0], listed: true },
    { ...lots.find(x => x.p === "watch"), sold: true },
  ],
  owned = [
    { t: "Дом на Палм-стрит", type: "Частный дом", v: 450000, listed: true },
    { t: "Дом на Палм-стрит", type: "Частный дом", v: 450000 },
    { t: "Апартаменты Coral", type: "Квартира", v: 165000 },
    ...Array.from({ length: 4 }, () => ({ t: "Sunset Cafe", type: "Кафе", v: 300000 })),
  ],
  buildings = [
    { t: "Дом на Палм-стрит", type: "Частный дом", v: 255000 },
    { t: "Дом на Палм-стрит", type: "Частный дом", v: 143000 },
    { t: "Дом на Палм-стрит", type: "Частный дом", v: 578000 },
    { t: "Дом на Палм-стрит", type: "Частный дом", v: 578000 },
    { t: "АЗС №13", type: "Заправка", v: 2125000 },
    { t: "Sunset Cafe", type: "Кафе", v: 440000 },
    { t: "Дом на Палм-стрит", type: "Частный дом", v: 25000 },
  ],
  filter = { cat: 0, min: 0, max: 55000, sort: 0 },
  sorts = ["Сначала новые", "Сначала дешевле", "Сначала дороже"],
  cats = ["Все", "Авто", "Предметы"],
  propertyCats = ["Все", "Жильё", "Бизнесы"],
  catalogFilter = { cat: 0, min: 0, max: 0, sort: 0 };
function priceField(label, value, onChange, caption = "", placeholder = "") {
  const action = actions.push(onChange) - 1;
  const display = placeholder && value === 0 ? "" : value.toLocaleString("en-US");
  return '<label class="field price-field">' + (caption ? '<small>' + caption + '</small>' : "") +
    '<span class="price-value"><span class="currency">$</span>' +
    '<input type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" ' +
    'aria-label="' + label + '" data-price-action="' + action + '" value="' +
    display + '" placeholder="' + placeholder + '"></span></label>';
}
const priceInput = "[data-price-action]";
screenEl.addEventListener("input", (event) => {
  const field = event.target;
  if (!field.matches(priceInput)) return;
  const digits = field.value.replace(/\D/g, "").slice(0, 10);
  if (field.value !== digits) field.value = digits;
  actions[Number(field.dataset.priceAction)]?.(Number(digits));
});
screenEl.addEventListener("focusout", ({ target }) => {
  if (target.matches(priceInput) && target.value)
    target.value = Number(target.value.replace(/\D/g, "")).toLocaleString("en-US");
});
screenEl.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && event.target.matches(priceInput)) {
    event.preventDefault();
    event.target.blur();
  }
});
function filters(o, property = false) {
  const categories = property ? propertyCats : cats;
  const redraw = () => filters(o, property);
  const price = (key, caption) =>
    priceField("Цена " + caption.toLowerCase(), o[key], value => {
      o[key] = value;
    }, caption, property && key === "max" ? "Без ограничения" : "");
  sheet(
    heading(
      "Фильтры",
      B(
        keyGlyph("□") + "Сбросить",
        () => filters({ cat: 0, min: 0, max: property ? 0 : 55000, sort: 0 }, property),
        "link",
      ),
    ) +
      '<div class="filter-group"><span>Категория</span>' +
      tabs(categories.map((cat, i) => (o.cat === i ? art("tab-check", 14, 10) : "") + cat), o.cat, (i) => {
        o.cat = i;
        redraw();
      }) + '</div>' +
      '<div class="filter-group"><span>Цена</span><div class="pair">' +
      price("min", "От") +
      price("max", "До") +
      '</div></div><div class="filter-group"><span>Сортировка</span><div>' +
      sorts
        .map((t, i) =>
          B(
            t + art(o.sort === i ? "radio-selected" : "radio-unselected", 20),
            () => {
              o.sort = i;
              redraw();
            },
            "radio " + (o.sort === i ? "on" : ""),
          ),
        )
        .join("") +
      "</div></div>" +
      btn("Применить", () => {
        if (o.max && o.max < o.min) [o.min, o.max] = [o.max, o.min];
        if (property) catalogFilter = o;
        else filter = o;
        render();
      }),
    24, "filters-sheet",
  );
}
function marketCategoryBar() {
  const configured = filter.min > 0 || filter.max !== 55000 || filter.sort !== 0;
  if (!configured) return tabs(cats, filter.cat, i => {
    filter.cat = i;
    render();
  });
  const chip = (title, reset) => B(title + '<span aria-hidden="true">×</span>', () => {
    reset();
    render();
  }, "filter-chip", "", "Сбросить: " + title);
  const title = filter.min ?
    money(filter.min) + (filter.max ? " — " + money(filter.max) : " и выше") :
    "До " + money(filter.max);
  return '<div class="tabs active-filters">' +
    (filter.cat ? chip(cats[filter.cat], () => { filter.cat = 0; }) : "") +
    (filter.min || filter.max !== 55000 ?
      chip(title, () => { filter.min = 0; filter.max = 55000; }) : "") +
    (filter.sort ? chip(sorts[filter.sort], () => { filter.sort = 0; }) : "") + "</div>";
}
views.market = () => {
  let l = [...lots, ...inventory.filter(x => x.listed && !x.sold)].filter(
    (x) =>
      !x.bought &&
      (!filter.cat || x.cat === filter.cat) &&
      x.v >= filter.min &&
      (!filter.max || x.v <= filter.max),
  );
  if (filter.sort) l.sort((a, b) => (a.v - b.v) * (filter.sort === 1 ? 1 : -1));
  return body(
    heading(
      "Маркет",
      B(
        keyGlyph("△") + "Мои лоты",
        () => go("mine"),
        "link",
      ),
    ) +
      '<div class="row">' +
      find("market") +
      circle("filter", () => filters({ ...filter })) +
      "</div>" +
      marketCategoryBar() +
      '<div class="scroll grid">' +
      (l
        .map((x) =>
          searchItem(B(
            img(x.p) + '<span class="tile-title">' + x.t + "</span><b>" + money(x.v) + "</b>",
            () => go("lot", x),
            "tile",
          ), x.t),
        )
        .join("")) + searchEmpty("Нет лотов") +
      "</div>",
  );
};
function confirmBuy(x) {
  if (x.bought || x.unavailable) {
    x.bought = true;
    sheet('<div class="purchase-success">' + art("buy-gone", 48) +
      '<h1>Лот уже куплен</h1><p>Другой игрок купил этот лот.<br>Деньги остались у тебя.</p></div>' +
      btn("Вернуться к лотам", () => {
        closeSheet(true);
        back();
      }), 24, "purchase-sheet");
    return;
  }
  const can = balance >= x.v;
  sheet(
    '<div class="row payment"><div><span>К оплате</span><h1>' +
      money(x.v) +
      '</h1></div><div class="wallet">' + art("wallet", 20) + money(balance) +
      '</div></div><div class="col">' +
      (can ? btn("Подтвердить покупку", () => {
        sheet('<div class="purchase-success purchase-loading">' + art("buy-spinner", 48) +
          '<h1>Покупаем лот…</h1><p>Ждём подтверждения покупки.</p></div>', 24, "purchase-sheet");
        balance -= x.v;
        x.bought = true;
        if (x.type) owned.unshift({ ...x, bought: false });
        else if (x.cat === 1) cars.push([x.t, x.p, x.p === "blue" ? "retry" : "available"]);
        else items.push({ ...x, bought: false });
        mail.unshift(["Покупка подтверждена", x.t + " теперь у тебя."]);
        const action = page.querySelector(".lot-actions .btn:last-child");
        action.disabled = true;
        action.textContent = "Продано";
        delayId = setTimeout(() => {
          sheet('<div class="purchase-success">' + art("buy-success", 48) +
            '<h1>Покупка успешна</h1><p>' +
            x.t + (x.cat === 1 ? " теперь в твоём гараже." : " теперь у тебя.") +
            "</p></div>" + btn("Понятно", () => {
              closeSheet(true);
              back();
            }), 24, "purchase-sheet");
        }, 480);
      }) : '<button class="btn insufficient" disabled>Недостаточно средств</button>') +
      btn("Отмена", closeSheet, true) +
      "</div>",
    24, "purchase-sheet" + (can ? "" : " purchase-error"),
  );
}
function unlist(x) {
  const subject = x.type ? "Объект " + x.t : x.p === "watch" ? "Часы " + x.t : x.t;
  sheet(
    '<div class="stack"><h1>Снять лот с продажи?</h1><p class="muted">' +
      subject + " исчезнет из каталога и останется у тебя.</p></div>" +
    '<div class="col">' + btn("Снять с продажи", () => {
      x.listed = false;
      inventory = inventory.filter(y => y !== x);
      closeSheet(true);
      back();
    }) + btn("Отмена", closeSheet, true) + "</div>",
    24, "purchase-sheet",
  );
}
const propertyIsBusiness = (x) => ["Кафе", "Заправка"].includes(x.type);
const object = (x) => {
  if (!x.type) return img(x.p, "", "width:64px;height:64px");
  const business = propertyIsBusiness(x);
  return '<span class="property-icon" style="background:' + (business ? "#7749ca" : "#33b895") + '">' +
    art(business ? "estate-business" : "estate-house", 24) + "</span>";
};
views.lot = (x) => {
  const mine = inventory.includes(x) || owned.includes(x);
  const title = x.type ? "Объект" : "Лот";
  const variant = x.type ? "property-details" : x.p === "watch" ? "watch-details" : "";
  const seller = !mine && x.seller !== false ?
    '<div class="seller"><small>Продавец</small>' +
      B(art("seller", 24) + '<span class="fill">Nickname</span>' + icon("right"),
        () => go("contact", 9), "row seller-row") + "</div>" : "";
  const map = x.type ? btn(art("map-black", 24) + "На карте", () => openMap(x.type === "Заправка" ? 3 : 5), true) : "";
  const purchase = x.bought || x.sold ? '<div class="center">Продано</div>' :
    mine ? x.type && !x.listed ?
      btn("Выставить на продажу", () => go("sell", x)) :
      btn("Снять с продажи", () => unlist(x), true) :
      btn("Купить", () => confirmBuy(x));
  return body(nav(title) +
    '<div class="lot-details ' + variant + '"><div class="lot-art">' +
      (x.type ? '<span class="property-hero">' + art(propertyIsBusiness(x) ? "estate-business" : "property-lot", 42.67) + "</span>" : img(x.p)) +
    '</div><div class="lot-info"><small>' +
      (x.type === "Частный дом" ? "Дом" : x.type || (x.cat === 1 ? "Автомобиль" : x.p === "watch" ? "Часы" : "Футболка")) +
      '</small><h2>' + x.t + "</h2><b>" + money(x.v) +
    '</b></div>' + map + seller +
    '</div><div class="fill"></div><div class="lot-actions col">' + purchase + "</div>");
};
views.mine = () => {
  const sell = () => go("choice");
  const add = inventory.length ? B(icon("plus"), sell, "circle right add-lot", "", "Продать") : "";
  return body(nav("Мои лоты", add) +
    (inventory.length ? scroll(inventory.map(x => B(
      object(x) + '<span class="fill">' + x.t + '<b>' + money(x.v) +
      '</b><small' + (x.sold ? ' class="sold-status"' : '') + '>' +
      (x.sold ? "Продано" : "Продаётся") + '</small></span>' + icon("right"),
      () => go("lot", x), "line my-lot-row",
    )).join("")) : emptyScreen("empty-lots", "У тебя пока нет лотов",
      "Выставь имущество на продажу,<br>чтобы оно появилось здесь", btn("Продать", sell))));
};
views.choice = () =>
  body(
    nav("Что хотите продать") +
      '<div class="pair">' +
      ["Автомобиль", "Предметы"]
        .map((t, i) =>
          B(
            '<span class="sale-badge" style="background:' + appColors[i ? 5 : 4] + '">' + art(i ? "sale-item" : "sale-car", 16) + "</span>" + t,
            () => go("pick", i),
            "big",
          ),
        )
        .join("") +
      "</div>",
  );
let items = [...new Map(lots.filter(x => x.cat === 2).map(x => [x.p, { ...x }])).values()];
const lotKind = (item) => item.type === "Частный дом" ? "Дом" :
  item.type || (item.cat === 1 ? "Спортивное купе" : item.p === "shirt" ? "Футболка" : "Часы");
views.pick = (i) =>
  body(nav("Что хотите продать") +
    scroll((i ? items : cars.map(([t, p]) => ({ t, p, v: 25000, cat: 1 })))
      .map(x => B(object(x) + '<span class="fill"><small>' + lotKind(x) +
        '</small>' + x.t + '</span>' + icon("right"),
        () => go("sell", { ...x }), "line pick-row",
      )).join("")));
let amount;
views.sell = (x) => {
  if (amount == null) amount = x.v;
  return body(
    nav("Новый лот") +
      '<div class="line">' +
      object(x) +
      '<div class="fill"><small>' + lotKind(x) + "</small>" + x.t + "</div>" +
      (x.type ? B(art("map-black", 24), () => openMap(propertyIsBusiness(x) ? 3 : 5),
        "circle sell-map", "", "На карте") : "") +
      '</div><div class="stack">Цена' +
      priceField("Цена", amount, value => {
        amount = value;
        const commission = Math.round(amount * 0.05);
        const [fee, net] = page.querySelectorAll(".sale-breakdown .row > span");
        fee.textContent = money(commission);
        net.textContent = money(amount - commission);
      }) +
      (x.type ? '<small class="market-value">Рыночная цена</small>' : "") +
      '</div><div class="fill"></div><div class="sale-breakdown">' +
      summary([
        ["Комиссия (5%)", money(Math.round(amount * 0.05))],
        ["Ты получишь", money(amount - Math.round(amount * 0.05))],
      ]) +
      "</div>" +
      btn("Выставить на продажу", () => {
        if (!amount)
          return notice(
            "Укажи цену",
            "Цена должна быть больше нуля",
          );
        const existing = inventory.find(lot => !lot.sold && lot.p === x.p && lot.t === x.t);
        if (!x.type && existing) {
          existing.v = amount;
          existing.listed = true;
          go("published", existing);
          return;
        }
        x.v = amount;
        x.listed = true;
        x.sold = false;
        amount = null;
        if (!x.type && !inventory.includes(x)) inventory.unshift(x);
        go("published", x);
      }),
  );
};
views.published = (x) =>
  body(
    '<div class="fill center published-copy">' + art("buy-success", 48) +
      '<h1>Лот опубликован</h1><p>Твой лот появился в маркете.</p></div>' +
      btn("Перейти к лоту", () => {
        const parent = stack.findLastIndex(([view]) => view === (x.type ? "estate" : "mine"));
        if (parent >= 0) stack.length = parent + 1;
        current = "lot";
        render("in", "published");
      }),
  );
views.estate = views.catalog = (a) => {
  const own = current === "estate";
  if (own && !owned.length) return body(heading("Недвижимость") + emptyScreen(
    "empty-property", "У тебя пока нет недвижимости",
    "Купить свой первый дом, квартиру или бизнес можно на маркете",
    btn("Перейти в маркет", () => go("catalog")),
  ));
  const category = own ? a : catalogFilter.cat;
  const properties = (own ? owned : buildings).filter(x =>
    !x.bought && (!category || (propertyIsBusiness(x) ? 2 : 1) === category) &&
    (own || x.v >= catalogFilter.min && (!catalogFilter.max || x.v <= catalogFilter.max)));
  if (!own && catalogFilter.sort) {
    properties.sort((a, b) => (a.v - b.v) * (catalogFilter.sort === 1 ? 1 : -1));
  }
  const rows = properties.map(x => searchItem(
    B(object(x) + '<span class="fill"><small>' + x.type + '</small>' + x.t +
      (own ? x.listed ? "<small>Выставлен на продажу</small>" : "" : "<b>" + money(x.v) + "</b>") +
      "</span>", () => go("lot", x), "line property-row"),
    x.t + " " + x.type,
  )).join("");
  return body(
    heading(own ? "Недвижимость" : "Маркет",
      B(keyGlyph("△") + (own ? "Маркет" : "Моя недвижимость"),
        () => own ? go("catalog") : back(), "link")) +
    (own ? "" : '<div class="row">' + find("catalog") +
      circle("filter", () => filters({ ...catalogFilter }, true)) + "</div>") +
    tabs(propertyCats, category, i => {
      if (own) arg = i;
      else catalogFilter.cat = i;
      render();
    }) +
    scroll(own ? rows || empty("Нет объектов") : rows + searchEmpty("Нет объектов")) +
    (own ? "" : btn(art("map-black", 24) + "Карта", () => openMap(-1), true)),
  );
};

let mail = [
  [
    "Твой лот продан",
    "Твой автомобиль Falcon успешно продан. Деньги уже зачислены на твой баланс.",
  ],
  [
    "Добро пожаловать в Coral City!",
    "Исследуй город, знакомься с его жителями, выполняй задания и открывай новые возможности.",
  ],
  ["Покупка подтверждена", "Дом на Палм-стрит теперь твой."],
];
function summary(rows) {
  return (
    '<div class="stack">' +
    rows
      .map(
        ([t, v]) => '<div class="row"><small>' + t + "</small><span>" + v + "</span></div>",
      )
      .join("") +
    "</div>"
  );
}
const mailAvatar = (letter) => {
  const property = letter[1].startsWith("Дом на Палм-стрит");
  return '<span class="property-icon" style="background:' + (property ? "#33b895" : "#ca9136") +
    '">' + art(property ? "estate-house" : "mail-market", 24) + "</span>";
};
views.mail = () => !mail.length ? body(heading("Почта") +
  emptyScreen("empty-mail", "У тебя пока нет писем", "Здесь будут важные письма", "", 70, 56)) :
  body(heading("Почта") + find("mail") + scroll(
  mail.map(x => searchItem(line(
    mailAvatar(x),
    x[0],
    x[0].startsWith("Добро") ? "Рады приветствовать тебя в Coral City!" : x[1],
    () => {
      mailRead.add(x);
      go("letter", x);
    },
    x[0] === "Твой лот продан" && !mailRead.has(x) ? dot : "",
  ), x.join(" "))).join("") + searchEmpty("Нет писем"),
));
views.letter = (x) => {
  const welcome = x[0].startsWith("Добро");
  const header = welcome ? "Добро пожаловать<br>в Coral City!" : esc(x[0]);
  const content = welcome ?
    "<p>Рады приветствовать тебя в Coral City!</p><p>" + esc(x[1]) +
    "</p><p>Желаем удачи в твоих начинаниях!</p><small>Администрация Coral City</small>" :
    "<p>" + esc(x[1]) + "</p>" + (x[0] === "Твой лот продан" ?
      '<small>Детали сделки</small>' + summary([
        ["Товар", "Falcon GT"], ["Цена продажи", "$25,000"],
        ["Комиссия", "−$1,250"], ["Зачислено", "$23,750"],
      ]) : "");
  return body(nav("Письмо") + scroll(
    '<div class="col letter-content"><h1>' + header +
    '</h1><div class="row letter-meta">' + mailAvatar(x) +
    '<div class="fill">' + (welcome ? "Администрация города" : "Маркет") +
    "<small>Сегодня, " + (welcome ? "09:30" : "10:24") + "</small></div></div>" +
    content + "</div>") +
    (welcome ? "" : btn("Перейти в маркет", () => go("market"), true)));
};

const cameraFrame = (selfie) => selfie
  ? '<div class="cover front-camera">' + img("man") + "</div>"
  : img("street", "cover");
function flipCamera() {
  const image = page.querySelector(".cover");
  if (page.querySelectorAll(".cover").length > 1 ||
      image?.getAnimations().some(animation => animation.playState === "running")) return;
  if (!image || reducedMotion.matches) {
    front = !front;
    render();
    return;
  }
  const template = document.createElement("template");
  template.innerHTML = cameraFrame(!front);
  const next = template.content.firstElementChild;
  page.insertBefore(next, image);
  front = !front;
  const easing = "cubic-bezier(.42,0,.28,1)";
  animate(next, [
    {transform:"perspective(900px) rotateY(-180deg)"},
    {transform:"perspective(900px) rotateY(0deg)"},
  ], 520, easing);
  cleanupAfter(animate(image, [
    {transform:"perspective(900px) rotateY(0deg)"},
    {transform:"perspective(900px) rotateY(180deg)"},
  ], 520, easing), navEpoch, () => image.remove());
}
views.camera = () =>
  cameraFrame(front) +
  body(
    nav("Камера") +
      '<div class="fill"></div><div class="row camera-controls">' +
      circle("pic", () => go("gallery")) +
      B(
        "",
        () => {
          photos.unshift(front ? "photo2" : "street");
          animate(page, [{ opacity: 0.15 }, { opacity: 1 }], 220, "ease-out");
        },
        "",
        "width:56px;height:56px;border-radius:50%;background:white;border:2px solid #444;outline:2px solid white",
        "Снять фото",
      ) +
      B(icon("flip") + '<span class="camera-shortcut pad-only">' + art("triangle-white", 20) + "</span>", flipCamera, "circle", "", "flip") +
      "</div>",
  );

const photoContent = (photo) => {
  if (photo === "photo2" || photo === "photo3") {
    const mayorPhoto = photo === "photo3";
    return img(mayorPhoto ? "hall" : "wallpaper", "photo-scene") +
      img(mayorPhoto ? "mayor" : "man", "photo-person");
  }
  return img(photo, "photo-scene" + (photo === "wallpaper" ? " waterfront" : ""));
};
views.gallery = () =>
  body(
    nav("Галерея") +
      '<div class="scroll gallery">' +
      photos
        .map((t, i) =>
          B(photoContent(t), () => go("viewer", i), "photo", "", "Фото " + (i + 1)),
        )
        .join("") +
      "</div>",
  );
views.viewer = (i) =>
  '<div class="photo-view cover">' + photoContent(photos[i]) + "</div>" + body(nav(""));
window.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (document.activeElement?.matches("[data-search], " + priceInput)) document.activeElement.blur();
  else back();
});
history.pushState(null, "", location.href);
window.onpopstate = () => {
  back();
  history.pushState(null, "", location.href);
};
document.querySelector("#indicator").onclick = () => home();
document.addEventListener("pointerdown", (e) => {
  if (!stage.contains(e.target) && !e.target.closest(".modes")) {
    if (editCb) endEdit(true);
  }
});
layout();
render();
installControls();
