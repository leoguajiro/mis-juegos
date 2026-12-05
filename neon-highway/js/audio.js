"use strict";
/* =====================================================================
   Neon Highway — js/audio.js
   All sound: Web Audio synth (created on first tap), the synthwave
   background loop, turbo / jump / crash / battery effects, mute.
   Nothing here touches the 3D scene.
   Classic scripts (NOT modules): they share one global scope, in the
   load order listed in index.html — exactly like the original single
   inline script. Shared state is declared in js/config.js.
   ===================================================================== */

/* ================= Audio (Web Audio synth, created on first tap) ================= */
var AC = null;
var musicEnabled = true, sfxEnabled = true;
var musicGain = null, sfxGain = null;
function ensureGains(){
  if(!AC) return;
  if(!musicGain){ try{ musicGain = AC.createGain(); musicGain.gain.value = 0.16; musicGain.connect(AC.destination); }catch(e){} }
  if(!sfxGain){ try{ sfxGain = AC.createGain(); sfxGain.gain.value = 1; sfxGain.connect(AC.destination); }catch(e){} }
}
function audio(){
  if(!AC){ try{ AC = new (window.AudioContext || window.webkitAudioContext)(); }catch(e){ AC = null; } }
  if(AC && AC.state === 'suspended') AC.resume();
  ensureGains();
  return AC;
}
function tone(freq, dur, type, vol, slideTo){
  if(!AC || !sfxEnabled) return;
  try{
    var o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if(slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(sfxGain || AC.destination); o.start(t); o.stop(t + dur + 0.02);
  }catch(e){}
}
function noiseBurst(dur, vol, freqFrom, freqTo){
  if(!AC || !sfxEnabled) return;
  try{
    var len = Math.floor(AC.sampleRate * dur), buf = AC.createBuffer(1, len, AC.sampleRate);
    var d = buf.getChannelData(0);
    for(var i=0;i<len;i++) d[i] = (Math.random()*2-1) * (1 - i/len);
    var src = AC.createBufferSource(); src.buffer = buf;
    var f = AC.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.9;
    var t = AC.currentTime;
    f.frequency.setValueAtTime(freqFrom, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), t + dur);
    var g = AC.createGain(); g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(sfxGain || AC.destination); src.start(t);
  }catch(e){}
}
var turboNodes = null;
function turboSoundStart(){
  if(!AC || turboNodes || !sfxEnabled) return;
  try{
    var len = AC.sampleRate * 1.2, buf = AC.createBuffer(1, len, AC.sampleRate);
    var d = buf.getChannelData(0);
    for(var i=0;i<len;i++) d[i] = Math.random()*2-1;
    var noise = AC.createBufferSource(); noise.buffer = buf; noise.loop = true;
    var f = AC.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.value = 700;
    var g = AC.createGain(); g.gain.value = 0.0;
    g.gain.linearRampToValueAtTime(0.055, AC.currentTime + 0.25);
    var osc = AC.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 68;
    var og = AC.createGain(); og.gain.value = 0.016;
    noise.connect(f); f.connect(g); g.connect(sfxGain || AC.destination);
    osc.connect(og); og.connect(sfxGain || AC.destination);
    noise.start(); osc.start();
    turboNodes = { noise: noise, osc: osc, g: g, f: f };
  }catch(e){ turboNodes = null; }
}
function turboSoundStop(){
  if(!turboNodes) return;
  var nodes = turboNodes; turboNodes = null;
  try{
    nodes.g.gain.cancelScheduledValues(AC.currentTime);
    nodes.g.gain.setValueAtTime(nodes.g.gain.value, AC.currentTime);
    nodes.g.gain.linearRampToValueAtTime(0.0, AC.currentTime + 0.18);
    setTimeout(function(){ try{ nodes.noise.stop(); }catch(e){} try{ nodes.osc.stop(); }catch(e){} }, 240);
  }catch(e){}
}
/* ================= Background music — synthwave loop (Web Audio) =================
   A 4-bar loop in A minor (Am – F – C – G) at 112 BPM, scheduled
   ahead with a look-ahead timer: soft pad chords, a pulsing bass,
   a square-wave arpeggio and a simple kick/hat. No audio files,
   everything is synthesised, and it runs through its own gain so
   it can be muted independently of the sound effects. */
var musicOn = false, musicTimer = null, musicStep = 0, nextStepTime = 0;
function midiHz(n){ return 440 * Math.pow(2, (n - 69) / 12); }
var MUSIC_CHORDS = [
  { root: 33, tones: [57, 60, 64] },
  { root: 29, tones: [53, 57, 60] },
  { root: 36, tones: [55, 60, 64] },
  { root: 31, tones: [55, 59, 62] }
];
function musicTone(freq, time, dur, type, vol){
  if(!AC || !musicGain) return;
  try{
    var o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    if(type === 'sawtooth' || type === 'square'){
      var f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = type === 'sawtooth' ? 850 : 2300;
      o.connect(f); f.connect(g);
    } else { o.connect(g); }
    g.connect(musicGain); o.start(time); o.stop(time + dur + 0.05);
  }catch(e){}
}
function kickAt(time){
  if(!AC || !musicGain) return;
  try{
    var o = AC.createOscillator(), g = AC.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(140, time); o.frequency.exponentialRampToValueAtTime(42, time + 0.14);
    g.gain.setValueAtTime(0.30, time); g.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
    o.connect(g); g.connect(musicGain); o.start(time); o.stop(time + 0.18);
  }catch(e){}
}
function hatAt(time, vol){
  if(!AC || !musicGain) return;
  try{
    var len = Math.floor(AC.sampleRate * 0.05), buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0);
    for(var i=0;i<len;i++) d[i] = (Math.random()*2-1) * (1 - i/len);
    var src = AC.createBufferSource(); src.buffer = buf;
    var f = AC.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6800;
    var g = AC.createGain(); g.gain.setValueAtTime(vol, time); g.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
    src.connect(f); f.connect(g); g.connect(musicGain); src.start(time);
  }catch(e){}
}
function scheduleMusicStep(step, time){
  var bar = Math.floor(step / 8) % 4, idx = step % 8, chord = MUSIC_CHORDS[bar];
  if(idx === 0){
    for(var i=0;i<chord.tones.length;i++){
      musicTone(midiHz(chord.tones[i]), time, 2.05, 'triangle', 0.055);
      musicTone(midiHz(chord.tones[i] + 12), time, 2.05, 'sine', 0.018);
    }
  }
  var bassMidi = chord.root + ((idx === 2 || idx === 6) ? 12 : 0);
  musicTone(midiHz(bassMidi), time, 0.24, 'sawtooth', idx % 2 === 0 ? 0.10 : 0.06);
  musicTone(midiHz(bassMidi), time, 0.24, 'sine', 0.13);
  var arpSeq = [0, 1, 2, 1, 0, 2, 1, 2];
  var arpMidi = chord.tones[arpSeq[idx]] + 12;
  musicTone(midiHz(arpMidi), time, 0.22, 'square', 0.026);
  musicTone(midiHz(arpMidi + 12), time, 0.16, 'sine', 0.014);
  if(idx % 2 === 0) kickAt(time);
  hatAt(time, idx % 2 === 1 ? 0.032 : 0.012);
}
function musicScheduler(){
  if(!musicOn || !AC) return;
  while(nextStepTime < AC.currentTime + 0.35){
    scheduleMusicStep(musicStep, nextStepTime);
    nextStepTime += 60 / 112 / 2;
    musicStep = (musicStep + 1) % 32;
  }
}
function startMusic(){
  if(!musicEnabled) return;
  audio(); if(!AC) return; ensureGains();
  if(musicOn) return;
  musicOn = true; musicStep = 0; nextStepTime = AC.currentTime + 0.08;
  if(musicTimer) clearInterval(musicTimer);
  musicTimer = setInterval(musicScheduler, 90);
  musicScheduler();
}
function stopMusic(){
  musicOn = false;
  if(musicTimer){ clearInterval(musicTimer); musicTimer = null; }
}
function sfx(name){
  if(!sfxEnabled) return;
  if(name==='battery'){ tone(540,.10,'square',.06,1180); setTimeout(function(){ tone(1180,.13,'sine',.12); },50); setTimeout(function(){ tone(1560,.16,'sine',.10); },105); }
  else if(name==='jump'){ noiseBurst(.5,.16,300,2400); tone(160,.45,'sawtooth',.05,520); }
  else if(name==='hit'){ noiseBurst(.35,.22,900,120); tone(140,.3,'square',.14,55); }
  else if(name==='explosion'){ noiseBurst(.9,.5,3200,55); tone(150,.85,'sawtooth',.3,32); tone(72,1.0,'sine',.34,26); setTimeout(function(){ noiseBurst(.5,.2,700,90); },90); setTimeout(function(){ tone(392,.2,'triangle',.1); },420); }
  else if(name==='over'){ tone(392,.25,'triangle',.14); setTimeout(function(){ tone(311,.25,'triangle',.14); },180); setTimeout(function(){ tone(233,.5,'triangle',.14); },360); }
  else if(name==='start'){ tone(523,.12,'triangle',.12); setTimeout(function(){ tone(784,.12,'triangle',.12); },110); setTimeout(function(){ tone(1046,.22,'triangle',.12); },220); }
}

