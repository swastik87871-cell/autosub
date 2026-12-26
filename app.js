import { group, pieces, srt, time, vtt } from './subs.js';
import { film } from './film.js';
const $ = id => document.getElementById(id), v = $('v'); let file, cues = [], name = 'captions', worker, busy = false, track, link;
const say = (text, x) => { if ($('say').textContent !== text) $('say').textContent = text; $('wait').hidden = x === undefined; if (x !== undefined) $('line').firstElementChild.style.width = x * 100 + '%'; };
function pick(f, title) {
  if (!f || busy) return; file = f; name = (title || f.name || 'captions').replace(/\.[^.]+$/, ''); cues = []; if (link) URL.revokeObjectURL(link); track?.remove(); track = null;
  v.src = link = URL.createObjectURL(f); $('work').hidden = false; $('done').hidden = true; say(''); $('work').scrollIntoView({ block: 'start' });
}
$('inapp').hidden = !/Instagram/.test(navigator.userAgent);
$('file').onchange = e => { pick(e.target.files[0]); e.target.value = ''; };
$('sample').onclick = async () => { try { const r = await fetch('sample.mp4'); if (!r.ok) throw 0; $('lang').value = 'en'; $('lang').onchange(); pick(await r.blob(), 'sample.mp4'); } catch { $('work').hidden = false; say('The sample could not be loaded. Check your internet and try again.'); } };

async function listen() {  // the sound of the file, as one channel at the speed Whisper wants
  const long = s => { if (s > 600 && s < Infinity) throw new Error('That is longer than 10 minutes. Cut it into shorter parts, or use the laptop version.'); }; long(v.duration);  // asked before reading it, because a long phone video can fill the memory
  const box = new OfflineAudioContext(1, 1, 16000), raw = await file.arrayBuffer().then(b => box.decodeAudioData(b)).catch(() => { throw new Error('No sound could be read from that file. If it does have sound, try an MP4 or MP3, a shorter part, or Chrome.'); }); long(raw.duration);
  const one = new Float32Array(raw.length); for (let c = 0; c < raw.numberOfChannels; c++) { const d = raw.getChannelData(c); for (let i = 0; i < d.length; i++) one[i] += d[i] / raw.numberOfChannels; } return one;
}
// Whisper's own small models write nonsense for Hindi and Urdu. This one was trained on Hindi, hears both, writes it in English letters, and has to be told 'en'. The version is fixed so nobody can change it under us.
const HINDI = 'ishaan-g/whisper-hinglish-swift_timestamped@eb0fe25c3aba1799633033ad4a58ef0cad877606', hindi = () => $('lang').value === 'hi';
$('lang').onchange = () => { $('model').disabled = hindi(); };  // there is only one model for it
async function work(job) {
  if (busy) return; busy = true; const off = ['go', 'film', 'file', 'sample'].map($); off.forEach(b => { b.disabled = true; }); const awake = await navigator.wakeLock?.request('screen').catch(() => { });  // a phone that falls asleep stops the work
  try { await job(); } catch (e) { say(e.message); } finally { awake?.release(); busy = false; off.forEach(b => { b.disabled = false; }); }
}
$('go').onclick = () => work(async () => {
  $('done').hidden = true; say('Listening to the file', .02); const sound = await listen(), parts = pieces(sound); if (!parts.length) throw new Error('No speech was found in this file.');
  worker ||= new Worker('worker.js', { type: 'module' }); const start = performance.now();
  const words = await new Promise((ok, no) => {
    worker.onerror = () => { worker = null; no(new Error('It could not start. It needs the internet the first time, and a recent browser.')); };
    worker.onmessage = ({ data: d }) => {
      if (d.words) ok(d.words); else if (d.failed) { console.error(d.failed); no(new Error('It could not finish. Check your internet, or try the faster model.')); }
      else if (d.parts) say(d.parts > 1 ? `Writing part ${d.part + 1} of ${d.parts}` : 'Writing the captions', .4 + .6 * (d.part + .3) / d.parts); else if (d.got < d.all) say(`Getting the speech model, ${Math.round(d.got / 1e6)} MB`, .4 * d.got / Math.max(d.all, 6e7));
    };
    worker.postMessage({ sound, parts, model: hindi() ? HINDI : 'onnx-community/' + $('model').value, language: hindi() ? 'en' : $('lang').value });
  });
  cues = group(words).filter(c => c[2]); if (!cues.length) throw new Error('No speech was found in this file.');
  list(); show(); $('film').hidden = !v.videoWidth && !file.type.startsWith('video'); $('done').hidden = false; say(`${cues.length} captions in ${Math.round((performance.now() - start) / 1000)} seconds. Press play to see them.`);
});
function show() { track?.remove(); track = document.createElement('track'); track.kind = 'captions'; track.label = 'Captions'; track.src = URL.createObjectURL(new Blob([vtt(cues)], { type: 'text/vtt' })); track.default = true; v.append(track); track.track.mode = 'showing'; }
function list() {
  $('cues').replaceChildren(...cues.map((c, i) => {
    const li = document.createElement('li'), b = document.createElement('button'), t = document.createElement('textarea'); b.type = 'button'; b.textContent = time(c[0]).slice(3, 8); b.setAttribute('aria-label', `Play from ${b.textContent}`); b.onclick = () => { v.currentTime = c[0]; v.play(); };
    t.value = c[2]; t.setAttribute('aria-label', `Caption ${i + 1}`); t.oninput = () => { c[2] = t.value.replace(/\s+/g, ' ').trim(); clearTimeout(show.t); show.t = setTimeout(show, 400); }; li.append(b, t); return li;
  }));
}
function give(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
$('save').onclick = () => give(new Blob([srt(cues.filter(c => c[2]))], { type: 'application/x-subrip' }), name + '.srt');
$('film').onclick = () => work(async () => {
  const at = p => say(`Putting the captions on the video, ${Math.floor(p * 20) * 5}%. Keep this page open.`, p); at(0); $('wait').scrollIntoView({ block: 'center' });
  try { give(await film(file, structuredClone(cues), at), name + ' with captions.mp4'); } catch (e) { console.error(e); throw new Error('This video could not be saved here. Check your internet, or try it on the phone that filmed it, a shorter part, or Chrome on a laptop. The .srt file still works.'); }
  say('Saved. Look in your downloads.');
});
