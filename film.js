// Draws the captions into the picture and makes an MP4. The sound is copied as it is, and nothing is uploaded.

// As few rows as fit, then as narrow as those rows allow, so no word is left alone on the last one.
export function fit(text, most, step, width) {
  const rows = max => text.split(/\s+/).reduce((out, word) => { const longer = `${out.at(-1)} ${word}`; if (out.length && width(longer) <= max) out[out.length - 1] = longer; else out.push(word); return out; }, []);
  let best = rows(most); for (let max = most - step; max > 0; max -= step) { const r = rows(max); if (r.length > best.length) break; best = r; } return best;
}
function write(pen, text) {
  const { width: w, height: h } = pen.canvas, px = Math.round(Math.min(w, h) * .062), most = w * .88, low = h * (h > w ? .8 : .93);  // upright videos: above the buttons of Reels, Shorts and Status
  Object.assign(pen, { font: `700 ${px}px system-ui, sans-serif`, textAlign: 'center', lineJoin: 'round', lineWidth: px / 5, strokeStyle: '#000', fillStyle: '#fff' });
  fit(text, most, px, s => pen.measureText(s).width).forEach((row, i, all) => { const y = low - (all.length - 1 - i) * px * 1.25; pen.strokeText(row, w / 2, y, most); pen.fillText(row, w / 2, y, most); });
}
export async function film(file, cues, progress) {
  const { ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output, Quality } = await import('https://cdn.jsdelivr.net/npm/mediabunny@1.66.8/dist/bundles/mediabunny.min.mjs');
  const target = new BufferTarget();  // shortcut: the new video is held in memory, about 40 MB a minute. Write it to disk instead if long videos fail on phones.
  const job = await Conversion.init({
    input: new Input({ source: new BlobSource(file), formats: ALL_FORMATS }), output: new Output({ format: new Mp4OutputFormat(), target }), showWarnings: false,
    tags: {},  // a phone writes the place into its videos, and this one is made for sharing
    audio: { codec: 'aac' },
    video: async track => {
      const w = await track.getDisplayWidth(), h = await track.getDisplayHeight(), k = Math.min(1, 1080 / Math.min(w, h)), canvas = document.createElement('canvas'), pen = canvas.getContext('2d');
      canvas.width = Math.round(w * k / 2) * 2; canvas.height = Math.round(h * k / 2) * 2;  // the format wants even numbers
      return {
        codec: 'avc', quality: new Quality('medium'), width: canvas.width, height: canvas.height, fit: 'fill', allowTransformationMetadata: false,
        process(frame) { frame.draw(pen, 0, 0, canvas.width, canvas.height); const cue = cues.find(c => c[0] <= frame.timestamp && frame.timestamp < c[1]); if (cue?.[2]) write(pen, cue[2]); return canvas; },
      };
    },
  });
  if (!['video', 'audio'].every(type => job.utilizedTracks.some(t => t.type === type))) throw new Error('Not possible here: ' + job.discardedTracks.map(d => d.reason));
  job.onProgress = progress; await job.execute(); return new Blob([target.buffer], { type: 'video/mp4' });
}
