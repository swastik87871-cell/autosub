// The subtitle rules of autosub.py, line for line: at most 2 lines of 42 letters, at most 6 seconds, and a new subtitle after each sentence.
export const MAX_LINE = 42, MAX_SECONDS = 6;
export function time(seconds, dot = ',') {
  let ms = Math.round(seconds * 1000); const h = Math.floor(ms / 3600000); ms %= 3600000; const m = Math.floor(ms / 60000); ms %= 60000; const s = Math.floor(ms / 1000);
  return [h, m, s].map(n => String(n).padStart(2, '0')).join(':') + dot + String(ms % 1000).padStart(3, '0');
}
export function wrap(text) {
  if (text.length <= MAX_LINE) return text;
  const words = text.split(/\s+/).filter(Boolean); let best = null;
  for (let i = 1; i < words.length; i++) { const a = words.slice(0, i).join(' '), b = words.slice(i).join(' '), score = Math.max(a.length, b.length); if (!best || score < best[0]) best = [score, a + '\n' + b]; }
  return best ? best[1] : text;
}
export function group(words) {
  const cues = []; let cur = []; const say = l => l.map(w => w[2]).join('').trim(), close = () => { cues.push([cur[0][0], cur.at(-1)[1], say(cur)]); cur = []; };
  for (const w of words) {
    // measure the wrapped lines: 84 letters can split into 45 and 38
    if (cur.length && (wrap(say([...cur, w])).split('\n').some(l => l.length > MAX_LINE) || w[1] - cur[0][0] > MAX_SECONDS)) close();
    cur.push(w); if (/[.?!।]$/.test(w[2].trimEnd())) close();
  }
  if (cur.length) close(); return cues;
}
export const srt = cues => cues.map(([s, e, t], i) => `${i + 1}\n${time(s)} --> ${time(e)}\n${wrap(t)}\n`).join('\n');
export const vtt = cues => 'WEBVTT\n\n' + cues.map(([s, e, t]) => `${time(s, '.')} --> ${time(e, '.')}\n${wrap(t).replace(/&/g, '&amp;').replace(/</g, '&lt;')}\n`).join('\n');
// Long sound is cut at its quietest moment between 20 and 28 seconds, so no word is split. Silent parts are left out: Whisper makes up words for them.
export function pieces(sound, rate = 16000) {
  const out = [], step = rate / 10, loud = i => { let n = 0; for (let k = i; k < Math.min(i + step, sound.length); k++) n += sound[k] * sound[k]; return Math.sqrt(n / step); };
  for (let at = 0; at < sound.length;) {
    let end = sound.length;
    if (end - at > 28 * rate) { let low = Infinity; for (let i = at + 20 * rate; i < at + 28 * rate; i += step) { const v = loud(i); if (v < low) { low = v; end = i + step / 2; } } }
    let peak = 0; for (let i = at; i < end; i += step) peak = Math.max(peak, loud(i));
    if (peak > .006) out.push([at, end]); at = end;
  }
  return out;
}
