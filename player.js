const { BrowserWindow, ipcMain, shell } = require("electron");
const { randomUUID } = require("node:crypto");
const path = require("node:path");

const timeout = (promise, ms = 6500) => {
  let timer;
  return Promise.race([promise, new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("Player timed out")), ms);
  })]).finally(() => clearTimeout(timer));
};

async function localDescription(peer, description) {
  await peer.setLocalDescription(description);
  if (peer.iceGatheringState !== "complete") {
    await new Promise(resolve => {
      const ready = () => {
        if (peer.iceGatheringState !== "complete") return;
        peer.removeEventListener("icegatheringstatechange", ready);
        resolve();
      };
      peer.addEventListener("icegatheringstatechange", ready);
      ready();
    });
  }
  return peer.localDescription.toJSON();
}

function findVideo() {
  return Array.from(document.querySelectorAll("video")).map((video, index) => {
    const box = video.getBoundingClientRect();
    const style = getComputedStyle(video);
    const visibleArea = Math.max(0, Math.min(box.right, innerWidth) - Math.max(box.left, 0))
      * Math.max(0, Math.min(box.bottom, innerHeight) - Math.max(box.top, 0));
    return { index, area: !video.paused && !video.ended && video.readyState >= 2
      && video.videoWidth && video.captureStream
      && style.visibility === "visible" && Number(style.opacity) > 0 ? visibleArea : 0 };
  }).reduce((best, video) => video.area > best.area ? video : best, { area: 0 });
}

async function connectSource(key, index, offer, describe) {
  const video = document.querySelectorAll("video")[index];
  if (!video || video.paused || video.ended || video.mediaKeys) throw new Error("Video unavailable");
  const stream = video.captureStream();
  const peer = new RTCPeerConnection({ iceServers: [] });
  const release = () => {
    peer.close();
    stream.getTracks().forEach(track => track.stop());
    delete globalThis[key];
  };
  globalThis[key] = release;
  try {
    if (!stream.getVideoTracks().length) throw new Error("No video track");
    await peer.setRemoteDescription(offer);
    for (const receiver of peer.getTransceivers()) {
      const track = stream.getTracks().find(item => item.kind === receiver.receiver.track.kind);
      if (!track) continue;
      receiver.direction = "sendonly";
      await receiver.sender.replaceTrack(track);
    }
    return await describe(peer, await peer.createAnswer());
  } catch (error) {
    release();
    throw error;
  }
}

const execute = (frame, fn, ...args) =>
  frame.executeJavaScript(`(${fn})(${args.map(value => JSON.stringify(value)).join(",")})`);

let active;
let generation = 0;

function closePlayer(source) {
  if (!source || active?.source === source) {
    generation++;
    if (active && !active.window.isDestroyed()) active.window.destroy();
  }
}

async function openPlayer(owner, source, settings) {
  if (active?.source === source && active.ready) {
    active.window.show();
    active.window.focus();
    return;
  }
  closePlayer();
  const request = generation;
  const candidates = await Promise.all(source.mainFrame.framesInSubtree.map(async frame => {
    try {
      return { frame, ...await timeout(execute(frame, findVideo), 2000) };
    } catch {
      return { area: 0 };
    }
  }));
  if (request !== generation || owner.isDestroyed() || source.isDestroyed()) return;
  const video = candidates.sort((a, b) => b.area - a.area)[0];
  if (!video?.area) return "Start a video in this pane first.";

  const bounds = owner.getBounds();
  const width = Math.min(bounds.width, 820);
  const height = Math.min(bounds.height, 520);
  const window = new BrowserWindow({
    parent: owner, show: false, frame: false, resizable: true, maximizable: false,
    x: bounds.x + Math.round((bounds.width - width) / 2),
    y: bounds.y + Math.round((bounds.height - height) / 2),
    width, height, minWidth: 320, minHeight: 205, backgroundColor: "#0b0f14",
    webPreferences: {
      contextIsolation: true, sandbox: true, preload: path.join(__dirname, "player-preload.js"),
      autoplayPolicy: "no-user-gesture-required", backgroundThrottling: false,
    },
  });
  const key = "__arenaPlayer_" + randomUUID();
  const state = { window, owner, source, floating: false, ready: false };
  const { processId, routingId } = video.frame;
  active = state;

  const constrain = () => {
    if (state.floating || window.isDestroyed() || owner.isDestroyed()) return;
    const area = owner.getBounds();
    window.setMaximumSize(area.width, area.height);
    if (state.restoreBounds) window.setBounds(area);
    else {
      const [w, h] = window.getSize();
      window.setSize(Math.min(w, area.width), Math.min(h, area.height));
    }
  };
  state.constrain = constrain;
  owner.on("resize", constrain);
  owner.on("move", constrain);
  const stop = () => closePlayer(source);
  const navigates = (_event, _url, sameDocument, isMainFrame, frameProcessId, frameRoutingId) => {
    if (!sameDocument && (isMainFrame || (processId === frameProcessId && routingId === frameRoutingId))) stop();
  };
  source.on("did-start-navigation", navigates);
  source.once("destroyed", stop);
  source.once("render-process-gone", stop);
  window.on("closed", () => {
    if (active === state) active = undefined;
    owner.removeListener("resize", constrain);
    owner.removeListener("move", constrain);
    source.removeListener("did-start-navigation", navigates);
    source.removeListener("destroyed", stop);
    source.removeListener("render-process-gone", stop);
    try { video.frame.executeJavaScript(`globalThis[${JSON.stringify(key)}]?.()`).catch(() => {}); } catch {}
    settings.onClose();
  });
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", event => event.preventDefault());
  constrain();

  try {
    await timeout(window.loadFile(path.join(__dirname, "renderer", "player.html")));
    const offer = await timeout(window.webContents.executeJavaScript(`createPlayerOffer(${localDescription})`));
    const answer = await timeout(video.frame.executeJavaScript(
      `(${connectSource})(${JSON.stringify(key)}, ${video.index}, ${JSON.stringify(offer)}, ${localDescription})`
    ));
    if (answer?.type !== "answer" || typeof answer.sdp !== "string" || answer.sdp.length > 32000) throw new Error("Invalid answer");
    await timeout(execute(window.webContents.mainFrame, async (answer, config) => {
      await initializePlayer(answer, config);
    }, answer, { language: settings.language, volume: settings.volume, muted: settings.muted, mac: process.platform === "darwin" }));
    if (window.isDestroyed()) return;
    state.ready = true;
    settings.onReady();
    window.show();
    window.focus();
  } catch {
    const cancelled = window.isDestroyed();
    if (!cancelled) window.destroy();
    if (!cancelled) return "Couldn’t capture this video. Try another stream or pane.";
  }
}

ipcMain.handle("player:control", (event, action) => {
  const state = active;
  if (!state?.ready || event.sender !== state.window.webContents) return;
  const { window, owner } = state;
  switch (action) {
    case "close":
      closePlayer();
      break;
    case "maximize":
      if (state.floating || owner.isDestroyed()) break;
      if (state.restoreBounds) {
        window.setBounds(state.restoreBounds);
        state.restoreBounds = null;
        state.constrain();
      } else {
        state.restoreBounds = window.getBounds();
        state.constrain();
      }
      return !!state.restoreBounds;
    case "float":
      state.floating = !state.floating;
      window.setParentWindow(state.floating ? null : owner);
      window.setAlwaysOnTop(state.floating, state.floating ? "floating" : "normal");
      if (state.floating) {
        state.normalBounds = state.restoreBounds || window.getBounds();
        state.restoreBounds = null;
        window.setMaximumSize(0, 0);
        window.setSize(430, 280);
      } else {
        state.constrain();
        window.setBounds(state.normalBounds);
        state.constrain();
      }
      window.focus();
      return state.floating;
    case "airplay":
      if (process.platform === "darwin") {
        return shell.openExternal("x-apple.systempreferences:com.apple.Displays-Settings.extension").then(() => true, () => false);
      }
      break;
  }
});

module.exports = { closePlayer, openPlayer };
