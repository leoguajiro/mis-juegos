/* ---------- Audio ---------- */
var actx = null;
function audio() {
  if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "interactive" });
  if (actx.state === "suspended") actx.resume();
  return actx;
}
function midiHz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
