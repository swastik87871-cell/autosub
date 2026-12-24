// Whisper, running on the visitor's own device. Only the speech model is downloaded; the sound never leaves this page.
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';
env.allowLocalModels = false; let made, which;
onmessage = async ({ data: { sound, parts, model, language } }) => {
  try {
    if (which !== model) {
      const files = {}; made = await pipeline('automatic-speech-recognition', model.split('@')[0], { revision: model.split('@')[1] || 'main', dtype: 'q8', device: 'wasm', progress_callback: p => { if (p.status === 'progress' && p.file && p.total) { files[p.file] = [p.loaded, p.total]; const v = Object.values(files); postMessage({ got: v.reduce((n, x) => n + x[0], 0), all: v.reduce((n, x) => n + x[1], 0) }); } } }); which = model;
    }
    const words = [];
    for (let i = 0; i < parts.length; i++) {
      postMessage({ part: i, parts: parts.length }); const [a, b] = parts[i], from = a / 16000, most = b / 16000;
      const r = await made(sound.subarray(a, b), { return_timestamps: 'word', language, task: 'transcribe' });
      for (const c of r.chunks || []) { const s = Math.min(from + (c.timestamp[0] ?? 0), most), e = Math.min(from + (c.timestamp[1] ?? c.timestamp[0] + .4), most); words.push([s, Math.max(e, s + .05), c.text]); }
    }
    postMessage({ words });
  } catch (e) { postMessage({ failed: String(e?.message || e) }); }
};
