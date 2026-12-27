/*
 * One voice, one thing at a time. A remark that comes by itself waits until the last sentence is over, and is dropped if it
 * would come too late. But when a child has done something since that sentence began, the answer to it comes at once.
 */
import recorded from './recorded.json';

const $ = (s) => document.querySelector(s), synth = window.speechSynthesis;
const voice = { clock: 0, until: 0, began: 0, touched: 0, next: null, over: true, last: '' };
let captionTimer, speaker = null;

// recorded speech: voice/<id>.mp3 next to the page, one file per sentence or remark; `recorded` lists the ids there are.
// Files are fetched only when they are said, so the page opens as fast as before. Anything not recorded uses the browser's voice.
const have = new Set(recorded), tape = new Audio(); let reel = [];
export function clipId(text) { let a = 0xdeadbeef, b = 0x41c6ce57; for (const ch of text) { const c = ch.codePointAt(0); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); }
export const sentences = (text) => text.match(/[^.!?]+[.!?]+/g)?.map((t) => t.trim()) ?? [text];
function clips(text) { const whole = clipId(text); if (have.has(whole)) return [whole]; const parts = sentences(text).map(clipId); return parts.every((c) => have.has(c)) ? parts : null; }
const stopTape = () => { reel = []; tape.onended = tape.onerror = null; tape.pause(); };
function play(list, done, fail) {
  reel = list.slice(); const mine = reel, lost = () => { if (reel === mine) { stopTape(); fail(); } }; // (a missing file is reported twice)
  const step = () => { if (reel !== mine) return; const id = mine.shift(); if (!id) return done(); tape.src = `./voice/${id}.mp3`; tape.play().catch((e) => { if (e.name !== 'AbortError') lost(); }); };
  tape.onended = step; tape.onerror = lost; step();
}

// the most human American voice this device has; the plain built-in ones come last
const BEST = [/natural|neural/i, /premium|enhanced|siri/i, /^google us english/i, /ava|samantha|allison|zoe|nora/i, /aria|jenny|michelle/i, /google/i, /zira|susan/i];
function choose() {
  const all = synth?.getVoices().filter((v) => /^en[-_]US/i.test(v.lang)) ?? [], rank = (v) => { const i = BEST.findIndex((r) => r.test(v.name)); return i < 0 ? 99 : i; };
  speaker = all.sort((a, b) => rank(a) - rank(b))[0] ?? null;
}
if (synth) { choose(); synth.addEventListener?.('voiceschanged', choose); }

const muted = () => $('#mute').ariaPressed === 'true';
export function utter(text, { rate = 0.9, pitch = 1.06, twice = false } = {}) {
  voice.next = null; voice.began = voice.clock + 0.001; voice.until = voice.clock + 0.5 + text.split(' ').length / 2.5; voice.last = text; voice.over = voice.cut = false;
  // the words are shown as well: for grown-ups, muted tablets and anyone who cannot hear
  $('#caption span').textContent = text; $('#caption').hidden = false; $('#caption').classList.remove('old'); clearTimeout(captionTimer); // they stay, so nobody has to remember them (on a very low screen they shrink to the button that says them again)
  captionTimer = setTimeout(() => $('#caption').classList.add('old'), 3200 + text.length * 80);
  stopTape(); voice.now = null; synth?.cancel(); if (muted()) return;
  const list = clips(text), start = voice.began; if (list) return play(list, () => { if (voice.began === start) voice.over = true; }, () => { if (voice.began === start) speak(text, rate, pitch, twice); });
  speak(text, rate, pitch, twice);
}
function speak(text, rate, pitch, twice) {
  if (!synth) return;
  const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; if (speaker) u.voice = speaker; u.rate = rate; u.pitch = pitch;
  const mark = voice.began; u.onend = () => { if (voice.began === mark) voice.over = true; };
  u.onerror = (e) => {
    if (voice.now !== u) return; // we stopped it ourselves
    // something else on this device spoke over it: say it once more
    if (e.error === 'interrupted' && !twice) setTimeout(() => { if (voice.now === u) utter(text, { rate, pitch, twice: true }); }, 500); else voice.cut = true;
  };
  voice.now = u; // cut off, or not allowed to speak: go by the length of the sentence (and keep hold of u, or some browsers forget to say it ended)
  synth.speak(u);
}
export const touched = () => { voice.touched = voice.clock; voice.next = null; };
export const quietFor = () => voice.clock - voice.touched;
export const interrupt = () => { voice.until = 0; voice.next = null; };
// a page opened from a link may not make a sound before the first touch: show the words, and a tap on them says them
export const show = (text) => { voice.last = text; $('#caption span').textContent = text; $('#caption').hidden = false; };
export const again = () => voice.last && utter(voice.last);
export const hush = () => { voice.now = voice.next = null; voice.until = 0; stopTape(); synth?.cancel(); };
// has the last sentence been said to its end? (a silent device goes by the length of the sentence)
export const finished = () => ((synth || have.size) && !muted() ? voice.over || voice.clock > voice.until + (voice.cut ? 0 : 6) : voice.clock > voice.until);
export function say(text) {
  if (voice.clock < voice.until && voice.touched <= voice.began) { voice.next = { text, late: voice.until + 3 }; return; }
  utter(text);
}
export function listen(dt) {
  voice.clock += dt; const n = voice.next; if (!n || voice.clock < voice.until) return;
  if (voice.clock > n.late) voice.next = null; else if ((!synth?.speaking && tape.paused) || voice.clock > voice.until + 2) utter(n.text);
}
