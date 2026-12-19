// Layouts from the Roblox Figma gameplay frames (748 × 345).
// Coordinates stay in scene units so the same scene scales on narrow screens.
const hudPresets = {
  target: {
    map: ["target-map.svg",-6.089,-227.264,236.25,511.56,13],
    route: ["target-route.svg",-6.089,-227.264,236.25,511.56,13],
    distance: 900,
    player: ["target-player.svg",53.25,59.87,16,16],
    pins: [[4,"target-destination.svg",113,19.61,16,18.781],[1,"target-city-hall.svg",24,43.02,14,16.433],[3,"target-gas-station.svg",100,47.02,14,16.433],[2,"target-hospital.svg",92,77.02,14,16.433]],
  },
  shirt: {
    map: ["shirt-map.svg",-6.089,-227.264,236.25,511.56,13],
    route: ["shirt-route.svg",-6.089,-227.264,236.25,511.56,13],
    distance: 900,
    player: ["target-player.svg",53.25,59.87,16,16],
    pins: [[1,"target-city-hall.svg",24,43.02,14,16.433],[3,"target-gas-station.svg",100,47.02,14,16.433],[2,"target-hospital.svg",92,77.02,14,16.433],[0,"shirt-clothing-store.svg",112.79,19.88,16,18.781]],
  },
  idle: {
    map: ["shirt-map.svg",-6.089,-227.264,236.25,511.56,13],
    player: ["target-player.svg",53.25,59.87,16,16],
    pins: [[1,"target-city-hall.svg",24,16.22,14,16.433],[3,"target-gas-station.svg",100,47.02,14,16.433],[2,"target-hospital.svg",92,77.02,14,16.433],[0,"idle-clothing-store.svg",48,49.39,16,18.781]],
  },
  city: {
    map: ["city-map.svg",-3.644,-103.151,137.025,296.705,13],
    route: ["city-route.svg",-0.75,-12.75,144,110,0],
    distance: 420,
    player: ["target-player.svg",53.25,59.87,16,16],
    pins: [[1,"city-city-hall.svg",16,34.21,16,18.781],[3,"target-gas-station.svg",102.6,43.78,14,16.433],[2,"target-hospital.svg",84.8,14.78,14,16.433]],
  },
  gas: {
    map: ["gas-map.svg",-3.644,-103.151,137.025,296.705,13],
    route: ["gas-route.svg",-0.75,-12.75,144,110,0],
    distance: 450,
    player: ["gas-player.svg",51.55,68.25,16,16],
    pins: [[1,"target-city-hall.svg",16,35.38,14,16.433],[3,"gas-gas-station.svg",102.6,42.61,16,18.781],[2,"target-hospital.svg",84.8,14.78,14,16.433]],
  },
  hospital: {
    map: ["hospital-map.svg",-3.644,-103.151,137.025,296.705,13],
    route: ["hospital-route.svg",-0.75,-12.75,144,110,0],
    distance: 430,
    player: ["target-player.svg",53.25,59.87,16,16],
    pins: [[1,"target-city-hall.svg",16,35.38,14,16.433],[3,"target-gas-station.svg",102.6,43.78,14,16.433],[2,"hospital-hospital.svg",84.8,13.61,16,18.781]],
  },
};
const hudRouteKeys = ["shirt", "city", "hospital", "gas", "target"];
function routeDistance(index) {
  return hudPresets[hudRouteKeys[index]]?.distance ?? 900;
}
const scene = document.querySelector("#gameplay");
const sceneCanvas = document.querySelector("#gameplay-canvas");
const sceneToggle = document.querySelector("#gameplay-toggle");
const minimap = document.querySelector("#gameplay-minimap");
let gameplayVisible = false;

function hudImage([name, x, y, width, height, rotation = 0], layer) {
  const image = new Image(width, height);
  image.src = "img/hud/" + name;
  image.alt = "";
  image.className = "hud-" + layer;
  image.style.left = x + "px";
  image.style.top = y + "px";
  if (rotation) image.style.rotate = rotation + "deg";
  return image;
}

function renderMinimap() {
  const preset = hudPresets[route < 0 ? "idle" : hudRouteKeys[route] || "target"];
  minimap.replaceChildren(hudImage(preset.map, "layer"));
  if (preset.route) {
    minimap.append(hudImage(preset.route, "layer"));
    const distance = document.createElement("span");
    distance.className = "hud-distance";
    distance.textContent = routeDistance(route) + " м";
    minimap.append(distance);
    minimap.setAttribute("aria-label", "Мини-карта. " + places[route][0] + ", " + distance.textContent);
  } else {
    minimap.setAttribute("aria-label", "Мини-карта. Нет активного маршрута");
  }
  minimap.append(hudImage(preset.player, "player"));
  for (const [defaultIndex, filename, x, y, w, h] of preset.pins) {
    // The fallback waypoint still opens the actual selected destination.
    const index = defaultIndex === 4 && route >= 5 ? route : defaultIndex;
    const pin = document.createElement("button");
    pin.type = "button";
    pin.className = "hud-pin";
    pin.dataset.hudPin = index;
    pin.setAttribute("aria-label", places[index][0]);
    if (index === route) pin.setAttribute("aria-current", "location");
    pin.style.left = x + "px";
    pin.style.top = y + "px";
    const icon = new Image();
    icon.alt = "";
    icon.src = "img/hud/" + filename;
    // Figma SVGs include a small amount of space for the outline.
    icon.style.width = w * 1.045 + "px";
    icon.style.height = h * 1.045 + "px";
    pin.append(icon);
    minimap.append(pin);
  }
}

function layoutGameplay() {
  const width = Math.max(1, Math.min(748, innerWidth - 24, (innerHeight - 80) * 748 / 345));
  const height = width * 345 / 748;
  scene.style.width = width + "px";
  scene.style.height = height + "px";
  scene.style.left = Math.round((innerWidth - width) / 2) + "px";
  scene.style.top = Math.round((innerHeight - height) / 2 + 15) + "px";
  sceneCanvas.style.setProperty("--scene-scale", width / 748);
}

function showGameplay(fromPhone = false) {
  if (gameplayVisible) return;
  if (fromPhone) endEdit(false);
  renderMinimap();
  gameplayVisible = true;
  stage.hidden = true;
  scene.hidden = false;
  sceneToggle.textContent = "Телефон";
  sceneToggle.setAttribute("aria-pressed", "true");
  layoutGameplay();
  refreshFocus(scene.querySelector('[aria-current="location"]'));
  if (fromPhone && mode !== "pad") sceneToggle.focus({preventScroll: true});
}

function showPhone(index = null) {
  if (!gameplayVisible) return;
  gameplayVisible = false;
  scene.hidden = true;
  stage.hidden = false;
  sceneToggle.textContent = "Игра";
  sceneToggle.setAttribute("aria-pressed", "false");
  layout();
  if (index != null) {
    if (current !== "map") openMap(index);
    else {
      if (selected !== index) {
        zoom = 1;
        mapOffset = [0, 0];
      }
      selected = index;
      render();
    }
  } else refreshFocus();
  if (mode !== "pad") {
    const target = index == null ? sceneToggle : page.querySelector(".map-pin[aria-label='" + places[index][0] + "']");
    (target || sceneToggle).focus({preventScroll: true});
  }
}

sceneToggle.addEventListener("click", () => gameplayVisible ? showPhone() : showGameplay());
minimap.addEventListener("click", event => {
  const button = event.target.closest("[data-hud-pin]");
  if (button) showPhone(Number(button.dataset.hudPin));
});
scene.addEventListener("pointerover", event => {
  if (mode === "pad" && event.pointerType === "mouse") setFocus(event.target.closest("[data-hud-pin]"));
});
scene.addEventListener("focusin", event => setFocus(event.target));
