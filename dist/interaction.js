const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const keyEase = "cubic-bezier(.32,0,.2,1)";
const openingTrack = [
  [0, 72, 72, 47.667, 220.667, 36, keyEase],
  [67, 64, 64, 51.667, 224.667, 32, "cubic-bezier(.38,.02,.72,.44)"],
  [105, 103, 135, 53.5, 214.5, 45, "cubic-bezier(.27,.26,.56,.77)"],
  [132, 156, 250, 47, 186, 51, "cubic-bezier(.22,.67,.29,1)"],
  [180, 249, 468, 34.5, 131, 39, "cubic-bezier(.24,.44,.55,.88)"],
  [282, 354, 755, 8, 22.5, 27, "cubic-bezier(.2,.72,.42,1)"],
  [467, 375, 812, 0, 0, 20],
];
const closingTrack = [
  [0, 375, 812, 0, 0, 20, "cubic-bezier(.3,.275,.666,.68)"],
  [50, 248, 492, 31, 92, 48, "cubic-bezier(.3,.38,.63,.74)"],
  [100, 151, 248, 37.5, 158, 47, "cubic-bezier(.28,.425,.61,.765)"],
  [150, 105, 135, 39.5, 193.5, 44, "cubic-bezier(.22,.45,.56,.873)"],
  [235, 78, 81, 45.5, 216.5, 39, "cubic-bezier(.2,.68,.39,1)"],
  [390, 72, 72, 47.667, 220.667, 36],
];
const alertTaskTrack = [
  [0, 327, 68, 24, 163, 48],
  [187, 327, 68, 24, 163, 48, "cubic-bezier(.3,0,.24,1)"],
  [252, 316, 66, 29.5, 164, 48, "cubic-bezier(.25,.05,.38,.76)"],
  [357, 351, 443, 12, 74, 38, "cubic-bezier(.2,.48,.42,.94)"],
  [502, 372, 768, 1.5, 8, 25, "cubic-bezier(.18,.65,.31,1)"],
  [687, 375, 812, 0, 0, 20],
];
const fadeCurve = "cubic-bezier(.37,0,.24,1)";
const shiftCurve = "cubic-bezier(.19,.80,.24,1)";
const sheetCurve = "cubic-bezier(.19,.85,.23,1)";
const preferredMode = () => {
  try {
    return (localStorage.getItem("roblox-controls") ?? localStorage.getItem("coral-controls")) === "pad" ? "pad" : "pc";
  } catch {
    return "pc";
  }
};
let mode = preferredMode();
let focused = null;
let originApp = null;
let originPhoto = null;
let navEpoch = 0;
let navHold = null;
let pendingNavigation = null;
function deferNavigation(action) {
  if (!navHold) return false;
  pendingNavigation = action;
  return true;
}
const stateLayer = document.querySelector("#background");

function animate(element, frames, duration, easing, delay = 0) {
  if (!element || reducedMotion.matches) return;
  return element.animate(frames, {
    duration,
    easing,
    delay,
    fill: "backwards",
  });
}

function normalizedRect(rect) {
  const box = screenEl.getBoundingClientRect();
  return {
    x: ((rect.left - box.left) * 375) / box.width,
    y: ((rect.top - box.top) * 812) / box.height,
    width: (rect.width * 375) / box.width,
    height: (rect.height * 812) / box.height,
  };
}

function windowFrames(track, rect, anchor) {
  const duration = track.at(-1)[0];
  return track.map(([time, width, height, x, y, corner, easing]) => {
    const horizontal = (375 - width) / (375 - anchor.width);
    const vertical = (812 - height) / (812 - anchor.height);
    const w = width + (rect.width - anchor.width) * horizontal;
    const h = height + (rect.height - anchor.height) * vertical;
    return {
      time, w, h,
      x: x + (rect.x - anchor.x) * horizontal,
      y: y + (rect.y - anchor.y) * vertical,
      corner, offset: time / duration, easing,
    };
  });
}
function clipFrames(frames) {
  return frames.map(({ x, y, w, h, corner, offset, easing }) => ({
    offset, easing,
    clipPath: `inset(${y}px ${375 - x - w}px ${812 - y - h}px ${x}px round ${corner}px)`,
  }));
}
function paintWindow(target, frames, app, closing) {
  const tint = document.createElement("div");
  tint.className = "window-color";
  tint.innerHTML = appSymbol(app.index);
  tint.style.setProperty("--app-color", appColors[app.index]);
  target.append(tint);
  const duration = frames.at(-1).time;
  const symbol = tint.firstElementChild;
  const transparent = [{ opacity: 1 }, { opacity: 0 }];
  const visible = [{ opacity: 0 }, { opacity: 1 }];
  const tintOpacity = closing ? visible : transparent;
  const symbolOpacity = closing ? visible : transparent;
  const curve = keyEase;
  tint.style.opacity = closing ? "1" : "0";
  symbol.style.opacity = closing ? "1" : "0";
  animate(tint, tintOpacity, closing ? 81 : 73, curve, closing ? 95 : 67);
  animate(symbol, symbolOpacity, closing ? 64 : 55, curve, closing ? 79 : 78);
  animate(symbol, frames.map(({ x, y, w, h, offset, easing }) => ({
    offset, easing,
    transform: `translate(${x + w / 2 - 24}px,${y + h / 2 - 24}px) scale(${w / 72})`,
  })), duration, "linear");
  return tint;
}
function cleanupAfter(animation, epoch, callback) {
  if (!animation) return;
  navHold = animation;
  animation.finished.then(() => {
    if (epoch !== navEpoch || navHold !== animation) return;
    if (callback) callback();
    for (const effect of page.getAnimations({subtree:true})) {
      if (effect.playState === "finished" && effect.constructor.name === "Animation") effect.cancel();
    }
    navHold = null;
    const pending = pendingNavigation;
    pendingNavigation = null;
    pending?.();
  }).catch(() => {});
}
function removeBackdrop() {
  stateLayer.replaceChildren();
  stateLayer.style.zIndex = "";
}
function clearMotion() {
  navEpoch++;
  navHold = null;
  pendingNavigation = null;
  removeBackdrop();
  page.querySelectorAll(".window-color").forEach((el) => el.remove());
  page.classList.remove("transition-view");
  screenEl.classList.remove("clock-transition");
  screenEl.getAnimations().filter(animation => animation.id === "clock-ink").forEach(animation => animation.cancel());
  page
    .getAnimations({ subtree: true })
    .forEach((animation) => animation.cancel());
}

function shiftClock(previous, epoch) {
  const dark = new Set(["home","alerts","task","camera","viewer"]);
  if (dark.has(previous) === dark.has(current)) return;
  screenEl.classList.add("clock-transition");
  const color = (view) => dark.has(view) ? "white" : "#111";
  const animation = animate(screenEl, [
    {"--clock-ink": color(previous)},
    {"--clock-ink": color(current)},
  ], 75, fadeCurve, previous === "viewer" ? 22 : 135);
  if (!animation) return;
  animation.id = "clock-ink";
  animation.finished.then(() => {
    if (navEpoch === epoch) screenEl.classList.remove("clock-transition");
  }).catch(() => {});
}
function transitionPage(previous, method, previousHome, sourceButton, sourceRect) {
  clearMotion();
  if (reducedMotion.matches || !method || previous === current) return;
  const epoch = navEpoch;
  shiftClock(previous, epoch);
  const opening = previous === "home" && current !== "alerts";
  const closing = current === "home" && previous !== "alerts";
  if ((opening || closing) && previousHome && originApp) {
    const app = originApp;
    const target = opening ? page : previousHome;
    const anchor = { x: 47.667, y: 220.667, width: 72, height: 72 };
    const wallpaper = opening ? previousHome : page.querySelector(".home");
    const icon = wallpaper.querySelector('[data-app="' + app.index + '"]');
    const destination = closing ? normalizedRect(icon.getBoundingClientRect()) : app.rect;
    const frames = windowFrames(opening ? openingTrack : closingTrack, destination, anchor);
    icon.style.visibility = "hidden";
    stateLayer.append(previousHome);
    if (closing) {
      previousHome.classList.add("closing-app");
      stateLayer.style.zIndex = "2";
      animate(wallpaper, [
        { backdropFilter: "none", filter: "blur(16px)", transform: "scale(1.14)" },
        { filter: "blur(0px)", transform: "none" },
      ], 370, "cubic-bezier(.24,.56,.46,1)");
    } else {
      wallpaper.animate([
        { filter: "blur(0px)", transform: "none", offset: 0 },
        { filter: "blur(0px)", transform: "none", offset: 67 / 467, easing: "cubic-bezier(.24,.48,.42,1)" },
        { filter: "blur(16px)", transform: "scale(1.12)", offset: 250 / 467 },
        { filter: "blur(16px)", transform: "scale(1.14)", offset: 1 },
      ], {duration:467, fill:"both"});
    }
    for (const content of target.children) {
      const initialTop = content.offsetTop;
      const duration = frames.at(-1).time;
      animate(content, frames.map(({ x, y, w, offset, easing }) => {
        const scale = w / 375;
        return {
          offset, easing, transformOrigin: "0 0",
          transform: `translate(${x}px,${y + initialTop * (scale - 1)}px) scale(${scale})`,
        };
      }), duration, "linear");
      const opacity = animate(content, closing ? [{opacity:1},{opacity:0}] : [{opacity:0},{opacity:1}],
        closing ? 59 : 78, keyEase, closing ? 60 : 96);
      if (closing) opacity?.effect.updateTiming({fill:"both"});
    }
    const tint = paintWindow(target, frames, app, closing);
    const animation = animate(target, clipFrames(frames), frames.at(-1).time, "linear");
    cleanupAfter(animation, epoch, () => {
      icon.style.visibility = "";
      tint.remove();
      removeBackdrop();
    });
    return;
  }
  if (previous === "alerts" && current === "task" && sourceRect && previousHome) {
    const rect = sourceRect;
    stateLayer.append(previousHome);
    const anchor = { x: 24, y: 163, width: 327, height: 68 };
    const frames = windowFrames(alertTaskTrack, rect, anchor);
    const old = previousHome.querySelector(".home .body");
    for (const piece of old?.children || []) {
      animate(piece, [{opacity:1},{opacity:0}], 110, fadeCurve, 245)
        ?.effect.updateTiming({fill:"both"});
    }
    animate(page, [{opacity:0},{opacity:1}], 76, fadeCurve, 292);
    cleanupAfter(animate(page, clipFrames(frames), 687, "linear"), epoch, removeBackdrop);
    return;
  }
  const openingPhoto = current === "viewer" && sourceButton?.classList.contains("photo");
  const closingPhoto = previous === "viewer" && current === "gallery";
  if ((openingPhoto || closingPhoto) && originPhoto && previousHome) {
    const gallery = openingPhoto ? previousHome : page;
    const viewer = openingPhoto ? page : previousHome;
    const thumb = gallery.querySelectorAll(".photo")[originPhoto.index];
    const photo = viewer.querySelector(".photo-view");
    const grid = gallery.querySelector(".gallery");
    if (thumb && photo && grid) {
      const backdrop = previousHome;
      stateLayer.append(backdrop);
      restoreSnapshotScroll(backdrop);
      if (closingPhoto) stateLayer.style.zIndex = "2";
      else page.style.backgroundColor = "transparent";
      if (closingPhoto) backdrop.style.background = "transparent";
      thumb.style.visibility = "hidden";
      const rect = normalizedRect(thumb.getBoundingClientRect());
      const small = {left:rect.x+"px",top:rect.y+"px",width:rect.width+"px",height:rect.height+"px"};
      const large = {left:"0px",top:"0px",width:"375px",height:"812px"};
      photo.style.inset = "auto";
      const frames = openingPhoto ? [small, large] : [large, small];
      const motion = animate(photo, frames, 490, "cubic-bezier(.22,.74,.22,1)");
      const galleryNav = gallery.querySelector("nav");
      const viewerNav = viewer.querySelector("nav");
      const appear = [{opacity:0},{opacity:1}];
      const leave = [{opacity:1},{opacity:0}];
      animate(grid, openingPhoto ? leave : appear, 197, fadeCurve)
        ?.effect.updateTiming({fill:"both"});
      animate(galleryNav, openingPhoto ? leave : appear, 95, fadeCurve, openingPhoto ? 0 : 260)
        ?.effect.updateTiming({fill:"both"});
      animate(viewerNav, openingPhoto ?
        [{opacity:0,scale:.73},{opacity:1,scale:1}] :
        [{opacity:1,scale:1},{opacity:0,scale:.73}], 285, shiftCurve, openingPhoto ? 70 : 0)
        ?.effect.updateTiming({fill:"both"});
      cleanupAfter(motion, epoch, () => {
        thumb.style.visibility = "";
        photo.style.inset = "";
        page.style.backgroundColor = "";
        removeBackdrop();
      });
      return;
    }
  }
  if (current === "alerts" && previous === "home" && previousHome) {
    const background = page.querySelector(".home");
    stateLayer.append(previousHome);
    const oldApps = previousHome.querySelector(".apps");
    const oldNotice = previousHome.querySelector(".notice");
    const leave = [{opacity:1},{opacity:0}];
    const arrive = [{opacity:0},{opacity:1}];
    animate(oldApps, leave, 190, fadeCurve)?.effect.updateTiming({fill:"both"});
    animate(oldApps, [
      {scale:1,filter:"blur(0px)",translate:"0 0"},
      {scale:.87,filter:"blur(14px)",translate:"0 68px"},
    ], 305, shiftCurve)?.effect.updateTiming({fill:"both"});
    animate(oldNotice, leave, 80, fadeCurve, 20)?.effect.updateTiming({fill:"both"});
    animate(oldNotice, [{scale:1,translate:"0 0"},{scale:.95,translate:"0 76px"}],
      180, shiftCurve)?.effect.updateTiming({fill:"both"});
    background.style.background = "transparent";
    page.style.backgroundColor = "transparent";
    const header = page.querySelector(".body > .row");
    animate(header?.querySelector("h1"), arrive, 117, fadeCurve, 39);
    animate(header?.querySelector(".clear-alerts"), arrive, 117, fadeCurve, 94);
    page.querySelectorAll(".alert-section").forEach((el, i) => {
      animate(el, arrive, 101, fadeCurve, i ? 188 : 110);
      animate(el, [{translate:"0 -57px"},{translate:"0 0"}], 351, shiftCurve, 55);
    });
    page.querySelectorAll(".notice").forEach((row, i) => {
      const delay = [86,126,166,205][i] || 205;
      animate(row, arrive, 119, fadeCurve, delay);
      animate(row, [{scale:.92,translate:"0 -57px"},{scale:1,translate:"0 0"}],
        351, shiftCurve, 55);
    });
    const timer = animate(background, [{opacity:1},{opacity:1}], 406, "linear");
    cleanupAfter(timer, epoch, () => {
      background.style.background = "";
      page.style.backgroundColor = "";
      removeBackdrop();
    });
    return;
  }
  if (current === "home") {
    if (previous === "alerts") {
      animate(page.querySelector(".apps"), [
        { opacity: 0, scale: .963, filter: "blur(6px)" },
        { opacity: 1, scale: 1, filter: "blur(0px)" },
      ], 189, "cubic-bezier(.33,0,.32,1)");
    }
    return;
  }
  if (!previousHome) return;
  const direction = method === "back" ? -1 : 1;
  const duration = current === "chat" ? 490 : 450;
  const curve = current === "chat" ? shiftCurve : "cubic-bezier(.18,.84,.24,1)";
  const inbound = direction * 375;
  const shift = (x) => ({translate:x + "px 0"});
  stateLayer.append(previousHome);
  restoreSnapshotScroll(previousHome);
  stateLayer.style.zIndex = "2";
  page.classList.add("transition-view");
  previousHome.classList.add("transition-view");
  animate(previousHome, [shift(0),shift(-inbound)], duration, curve)?.effect.updateTiming({fill:"both"});
  const oldHeading = pageHeading(previousHome);
  const newHeading = pageHeading(page);
  if (oldHeading) {
    animate(oldHeading, [shift(0),shift(inbound)], duration, curve);
    animate(oldHeading, [{opacity:1},{opacity:0}], 120, fadeCurve)?.effect.updateTiming({fill:"both"});
  }
  if (newHeading) {
    animate(newHeading, [shift(-inbound),shift(0)], duration, curve);
    animate(newHeading, [{opacity:0},{opacity:1}], 145, fadeCurve, 120);
    const arrow = newHeading.querySelector(".circle");
    if (arrow) animate(arrow, [{scale:.62},{scale:1}], 320, "cubic-bezier(.17,.8,.24,1)", 120);
  }
  cleanupAfter(animate(page, [shift(inbound),shift(0)], duration, curve), epoch, () => {
    page.classList.remove("transition-view");
    removeBackdrop();
  });
}

function pageHeading(view) {
  return view.querySelector("nav") || view.querySelector(".body > .row:first-child, .garage-heading");
}
function restoreSnapshotScroll(view) {
  const list = view.querySelector(".scroll");
  if (list) list.scrollTop = Number(view.dataset.scroll || 0);
}

function fadeHomeAlerts() {
  if (reducedMotion.matches) return Promise.resolve();
  const curve = "cubic-bezier(.35,.03,.55,1)";
  const animations = [
    animate(page.querySelector(".body > .row"), [
      {opacity:1,filter:"blur(0px)"},{opacity:0,filter:"blur(9px)"},
    ], 134, curve),
  ];
  page.querySelectorAll(".notice, .alert-section").forEach((row, index) => {
    animations.push(animate(row, [
      { opacity: 1, filter: "blur(0px)" },
      { opacity: 0, filter: "blur(18px)" },
    ], 197, curve, index * 21));
  });
  const lock = {};
  navHold = lock;
  return Promise.all(animations.filter(Boolean).map(animation => {
    animation.effect.updateTiming({fill:"both"});
    return animation.finished.catch(() => {});
  })).then(() => {
    if (navHold !== lock) return;
    navHold = null;
    const pending = pendingNavigation;
    pendingNavigation = null;
    pending?.();
  });
}
function modalMotion(open, panel) {
  const transform = getComputedStyle(panel).transform;
  const shade = getComputedStyle(overlay).backgroundColor;
  panel.getAnimations().forEach(animation => animation.cancel());
  overlay.getAnimations().forEach(animation => animation.cancel());
  const slide = animate(panel, open ?
    [{transform:"translateY(100%)"},{transform:"none"}] :
    [{transform},{transform:"translateY(100%)"}], open ? 485 : 255, sheetCurve);
  const dim = animate(overlay, open ?
    [{backgroundColor:"transparent"},{backgroundColor:"rgba(0,0,0,.4)"}] :
    [{backgroundColor:shade},{backgroundColor:"transparent"}],
    open ? 290 : 200, "cubic-bezier(.28,0,.20,1)");
  if (!open) {
    dim?.effect.updateTiming({fill:"both"});
    slide?.effect.updateTiming({fill:"both"});
  }
  return slide?.finished.catch(() => {}) || Promise.resolve();
}

function resizeModal(panel, height) {
  if (reducedMotion.matches || !height || !panel) return;
  const next = panel.offsetHeight;
  if (Math.abs(height - next) < 1) return;
  panel.getAnimations().filter(animation => animation.id === "sheet-size").forEach(animation => animation.cancel());
  const animation = animate(panel, [
    {height:height+"px",overflow:"hidden"},
    {height:next+"px",overflow:"hidden"},
  ], 230, sheetCurve);
  if (animation) animation.id = "sheet-size";
}

const focusScope = () => (gameplayVisible ? scene : editCb ? edit : modal ? overlay : page);
const padControl = "button[data-hud-pin], button[data-act]:not(.back-command,.map-hit-area), input[data-search], input[data-price-action], #edit input, #edit button";
function canFocus(element, scope = focusScope()) {
  if (!element || !scope.contains(element) || !element.matches(padControl) ||
      element.matches(":disabled,[aria-disabled='true']") ||
      element.closest("[inert],[hidden]") || !element.getClientRects().length ||
      getComputedStyle(element).visibility !== "visible") return false;
  const canvas = element.closest(".mapcanvas");
  if (!canvas) return true;
  const bounds = canvas.getBoundingClientRect();
  const marker = element.getBoundingClientRect();
  return marker.right > bounds.left && marker.left < bounds.right &&
    marker.bottom > bounds.top && marker.top < bounds.bottom;
}
function focusables() {
  const scope = focusScope();
  return [...scope.querySelectorAll(padControl)].filter(element => canFocus(element, scope));
}
function releaseFocus() {
  focused?.classList.remove("game-focus", "pad-focus-anchor");
  focused = null;
}
function setFocus(element, scrollIntoView = false) {
  if (mode !== "pad" || element === focused || !canFocus(element)) return;
  releaseFocus();
  focused = element;
  if (element.matches("button") && getComputedStyle(element).position === "static")
    element.classList.add("pad-focus-anchor");
  element.classList.add("game-focus");
  if (scrollIntoView)
    element.scrollIntoView({ block: "nearest", inline: "nearest" });
  const caption = document.querySelector(".pad-caption");
  if (caption) {
    const value =
      element.dataset.app != null ? element.getAttribute("aria-label") : null;
    caption.hidden = !(value && current === "home");
    const text = caption.firstElementChild;
    if (value && text.textContent !== value) {
      text.textContent = value;
      animate(
        text,
        [{ opacity: 0 }, { opacity: 1 }],
        116,
        "cubic-bezier(.30,0,.32,1)",
      );
    }
  }
}

function focusName(button) {
  return (
    button?.getAttribute("aria-label") || button?.textContent?.trim() || ""
  );
}
function refreshFocus(prefer, previousName = "") {
  releaseFocus();
  if (mode === "pad") {
    const list = focusables();
    setFocus(
      (list.includes(prefer) ? prefer : null) ||
        list.find((b) => previousName && focusName(b) === previousName) ||
        list.find((b) => b.matches(".notice,.line,.tile,.photo,.btn")) ||
        list[0],
    );
  }
}
function changeMode(value) {
  if (mode === value && document.body.dataset.mode === value && focused) return;
  mode = value;
  document.body.dataset.mode = value;
  document.querySelectorAll(".modes button[data-mode]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.mode === value));
  });
  try {
    localStorage.setItem("roblox-controls", value);
  } catch {}
  refreshFocus();
}
function moveFocus(dx, dy) {
  const list = focusables();
  if (!focused || !list.includes(focused)) {
    setFocus(list[0], true);
    return;
  }
  const a = focused.getBoundingClientRect();
  const x = a.x + a.width / 2,
    y = a.y + a.height / 2;
  let best = null,
    bestCost = Infinity;
  for (const el of list) {
    if (el === focused) continue;
    const b = el.getBoundingClientRect(),
      bx = b.x + b.width / 2 - x,
      by = b.y + b.height / 2 - y;
    const axis = dx ? bx * dx : by * dy,
      cross = Math.abs(dx ? by : bx);
    if (axis <= 4) continue;
    const score = axis + cross * 3;
    if (score < bestCost) {
      best = el;
      bestCost = score;
    }
  }
  if (best) setFocus(best, true);
}
function activateFocus() {
  if (!canFocus(focused)) return;
  if (focused.matches("input")) focused.focus({preventScroll:true});
  else focused.click();
}
function installControls() {
  const modes = document.querySelector(".modes");
  modes.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button[data-mode]")) e.preventDefault();
  });
  modes.addEventListener("click", (e) => {
    if (e.target.matches("button[data-mode]"))
      changeMode(e.target.dataset.mode);
  });
  screenEl.addEventListener("pointerover", (e) => {
    if (mode === "pad" && e.pointerType === "mouse") setFocus(e.target.closest(padControl));
  });
  screenEl.addEventListener("focusin", (e) => setFocus(e.target));
  document.addEventListener("keydown", (e) => {
    if (!gameplayVisible && modal && e.key === "Tab") {
      const controls = focusables();
      e.preventDefault();
      if (!controls.length) return;
      const active = controls.indexOf(document.activeElement);
      const next = active < 0 ? (e.shiftKey ? controls.length - 1 : 0) :
        (active + (e.shiftKey ? -1 : 1) + controls.length) % controls.length;
      controls[next].focus();
      return;
    }
    if (mode !== "pad" || document.activeElement?.tagName === "INPUT") return;
    if (e.target.closest(".modes") && ["Enter", " "].includes(e.key)) return;
    const directions = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    if (directions[e.key]) {
      e.preventDefault();
      moveFocus(...directions[e.key]);
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      activateFocus();
    }
  });
  function readGamepad() {
    try {
      return navigator.getGamepads?.().find(Boolean);
    } catch {
      return null;
    }
  }
  let pressed = [];
  function tick() {
    const pad = mode === "pad" ? readGamepad() : null;
    if (mode === "pad" && pad) {
      const b = pad.buttons.map((button) => button.pressed);
      const x = pad.axes[0] || 0,
        y = pad.axes[1] || 0;
      b[12] ||= y < -0.55;
      b[13] ||= y > 0.55;
      b[14] ||= x < -0.55;
      b[15] ||= x > 0.55;
      const edge = (i) => b[i] && !pressed[i];
      if (edge(12)) moveFocus(0, -1);
      if (edge(13)) moveFocus(0, 1);
      if (edge(14)) moveFocus(-1, 0);
      if (edge(15)) moveFocus(1, 0);
      if (edge(0)) activateFocus();
      if (edge(1)) back();
      if (edge(9) && !modal) home();
      pressed = b;
    } else pressed = [];
    requestAnimationFrame(tick);
  }
  changeMode(mode);
  requestAnimationFrame(tick);
}

function noFocusForNavigation() {
  releaseFocus();
  const caption = page.querySelector(".pad-caption");
  if (caption) caption.hidden = true;
}
