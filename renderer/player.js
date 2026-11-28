const get = id => document.getElementById(id);
const video = document.querySelector("video");
const message = get("status");
const peer = new RTCPeerConnection({ iceServers: [] });
const stream = new MediaStream();
let language = "en";
const t = value => language === "tr" ? (globalThis.FA_TRANSLATIONS[value] || value) : value;
const command = action => playerControls.command(action);
const label = (button, value) => {
  button.title = t(value);
  button.setAttribute("aria-label", t(value));
};

peer.ontrack = ({ track }) => {
  stream.addTrack(track);
  track.addEventListener("ended", () => {
    if (track.kind === "video") message.textContent = t("The stream ended.");
  });
};
peer.onconnectionstatechange = () => {
  if (peer.connectionState === "failed" || peer.connectionState === "disconnected") {
    message.textContent = t("The video connection was interrupted.");
  } else if (peer.connectionState === "connected") message.textContent = "";
};
video.srcObject = stream;

async function createPlayerOffer(describe) {
  peer.addTransceiver("video", { direction: "recvonly" });
  peer.addTransceiver("audio", { direction: "recvonly" });
  return describe(peer, await peer.createOffer());
}

async function initializePlayer(answer, config) {
  language = config.language;
  document.documentElement.lang = language;
  document.title = t(document.title);
  document.querySelector("strong").textContent = document.title;
  get("float").textContent = t("Picture in Picture");
  get("airplay").hidden = !config.mac;
  label(get("airplay"), "AirPlay screen mirroring");
  label(get("maximize"), "Maximize");
  label(get("close"), "Close");
  label(get("volume"), "Volume");
  video.volume = get("volume").value = config.volume;
  video.muted = config.muted;
  paintPlay();
  paintMute();
  await peer.setRemoteDescription(answer);
  if (!video.videoWidth) {
    await new Promise(resolve => video.addEventListener("loadeddata", resolve, { once: true }));
  }
}

function paintPlay() {
  const button = get("play");
  button.textContent = video.paused ? "▶" : "Ⅱ";
  label(button, video.paused ? "Play" : "Pause");
}
function paintMute() {
  const button = get("mute");
  button.textContent = video.muted ? "♪̸" : "♫";
  button.setAttribute("aria-pressed", String(video.muted));
  label(button, video.muted ? "Unmute" : "Mute");
}

video.onplay = video.onpause = paintPlay;
get("play").onclick = () => video.paused ? video.play().catch(() => {}) : video.pause();
get("mute").onclick = () => { video.muted = !video.muted; paintMute(); };
get("volume").oninput = event => { video.volume = +event.target.value; video.muted = false; paintMute(); };
get("close").onclick = () => command("close");
get("maximize").onclick = async () => label(get("maximize"), await command("maximize") ? "Restore" : "Maximize");
get("float").onclick = async () => {
  const floating = await command("float");
  get("maximize").hidden = !!floating;
  label(get("maximize"), "Maximize");
  get("float").textContent = t(floating ? "Return to app" : "Picture in Picture");
  get("float").setAttribute("aria-pressed", String(!!floating));
};
get("airplay").onclick = () => {
  message.textContent = t("Choose your AirPlay display in macOS Displays settings or Control Center → Screen Mirroring.");
  command("airplay");
};
addEventListener("keydown", event => {
  if (event.key === "Escape") command("close");
});
addEventListener("pagehide", () => peer.close());
