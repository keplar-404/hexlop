// Checks that sound files are the sound that was asked for, before they go into a video. The model is LAION's CLAP
// (HTSAT, unfused; Apache 2.0), which scores how well a sound matches a line of text. It hears and makes no sound.
// transformers.js runs it in headless Chrome through models.js, as motlab depth and motlab matte do.
//
// A score against the request alone says little: CLAP gives most sounds some similarity to most words. So each sound
// is scored against the request and against sounds it could be mistaken for (the --not lines, music, speech and noise,
// and a list of common sounds), and the scores are a softmax over all of them. A sound passes when a request line
// wins outright. How often that is right was measured on FSD50K: docs/cli.md, Checking sound effects.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { PAGE_HELPERS, TRANSFORMERS, modelPage } from './models.js';

export const MODEL = 'Xenova/clap-htsat-unfused';
export const AUDIO = { '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.oga': 'audio/ogg', '.opus': 'audio/ogg', '.flac': 'audio/flac', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.webm': 'audio/webm' };
// Sounds that turn up under almost any search and are never the effect asked for: a track named "Coin", a voice
// saying "coin", room tone. Each is scored as a rival unless the request is one of them.
export const ALWAYS_NOT = ['music', 'a person speaking', 'background noise'];
// Common sounds scored as rivals too, so a sound that is plainly something else fails even when no --not names it.
// One that shares a word with a --want line is left out, so "a door slamming" is not scored against "a door".
// "metal clanking" was tried and left out: with LAION's larger CLAP it was the rival in 6 of the 9 right sounds it
// rejected on FSD50K (coins, cutlery, typing). "heavy" is not a word that counts, so a heavy door keeps the thud rival.
export const COMMON = ['a heavy impact or thud', 'a whoosh', 'a click', 'an electronic beep', 'a bell ringing', 'water splashing',
  'wind blowing', 'an engine running', 'birds chirping', 'applause', 'a crowd of people', 'an explosion', 'wood creaking',
  'paper rustling', 'a machine humming', 'a cat meowing', 'rain falling', 'a car horn', 'liquid pouring'];
const STOP = new Set(['a', 'an', 'the', 'of', 'or', 'and', 'on', 'in', 'into', 'at', 'with', 'being', 'sound', 'heavy', 'some']);
const words = t => new Set(t.toLowerCase().match(/[a-z0-9]+/g)?.filter(w => !STOP.has(w)) || []);
// The labels a sound is scored against: the want lines first, then the rivals.
export function rivalsFor(want, not = []) {
  const said = new Set(want.flatMap(w => [...words(w)]));
  const common = COMMON.filter(c => ![...words(c)].some(w => said.has(w)));
  const lower = new Set(want.map(s => s.toLowerCase()));
  return [...new Set([...not, ...ALWAYS_NOT, ...common])].filter(s => !lower.has(s.toLowerCase()));
}
// A match needs half the score on the want lines and a want line above every rival; unsure is a quarter or more.
// On 99 clean FSD50K clips in 10 classes, with 3 close rivals named per class, 0.4 / 0.5 / 0.6 passed 91 / 91 / 90% of
// the right sounds and let through 9 / 6 / 5 of 891 wrong ones.
export const PASS = 0.5, UNSURE = 0.25;
const WINDOW = 10;   // seconds CLAP hears at once; longer sounds are cut to the 10 s from where they become audible

// The sound files in paths: files as given, folders searched through, leaving out hidden files and folders, in order.
// The count line under the list: every result, so the numbers add up to the files read.
export function tally(sounds) {
  const n = k => sounds.filter(s => s.result === k).length;
  const extra = ['silent', 'error'].filter(k => n(k)).map(k => `, ${n(k)} ${k}`).join('');
  return `${n('match')} match, ${n('unsure')} unsure, ${n('no')} no${extra} of ${sounds.length}`;
}

export function audioFiles(paths) {
  const out = [];
  const walk = p => {
    const s = statSync(p);
    if (s.isDirectory()) { for (const n of readdirSync(p).sort()) if (!n.startsWith('.')) walk(join(p, n)); }
    else if (AUDIO[extname(p).toLowerCase()]) out.push(p);
  };
  for (const p of paths) {
    const f = resolve(p);
    let s; try { s = statSync(f); } catch { throw new Error(`${p}: not found`); }
    if (s.isFile() && !AUDIO[extname(f).toLowerCase()]) throw new Error(`${p}: not a sound file (${Object.keys(AUDIO).join(' ')})`);
    walk(f);
  }
  return out;
}

// probs: one per label, in the order of want then not. Returns the verdict for one sound.
export function verdict(probs, nWant) {
  const want = probs.slice(0, nWant), rivals = probs.slice(nWant);
  const score = want.reduce((a, b) => a + b, 0);
  const best = Math.max(...want), rival = Math.max(...rivals);
  const top = probs.indexOf(Math.max(...probs));
  const result = score >= PASS && best > rival ? 'match' : score >= UNSURE ? 'unsure' : 'no';
  return { score, result, top };
}

const PAGE = `<!doctype html><meta charset="utf-8"><title>motlab sfx</title><script type="module">
import { AutoProcessor, AutoTokenizer, ClapModel } from '${TRANSFORMERS}';
${PAGE_HELPERS}
window.sfxSetup = async cpu => {
  const gpu = !cpu && navigator.gpu ? await navigator.gpu.requestAdapter().catch(() => null) : null;
  const device = gpu ? 'webgpu' : 'wasm', dtype = gpu ? (gpu.features.has('shader-f16') ? 'fp16' : 'fp32') : 'q8';
  const file = { fp16: 'model_fp16', fp32: 'model', q8: 'model_quantized' }[dtype] + '.onnx';
  const progress_callback = await progress('${MODEL}', ['onnx/' + file]);
  window.tokenizer = await AutoTokenizer.from_pretrained('${MODEL}');
  window.processor = await AutoProcessor.from_pretrained('${MODEL}');
  window.model = await ClapModel.from_pretrained('${MODEL}', { device, dtype, progress_callback });
  return { device, dtype };
};
window.sfxLabels = labels => { window.text = window.tokenizer(labels.map(l => 'This is a sound of ' + l + '.'), { padding: true, truncation: true }); };
// Decoded at 48 kHz (CLAP's rate) and mixed to mono. A sound longer than ${WINDOW} s is cut to the ${WINDOW} s from the first
// sample within 40 dB of its peak, so the same file always gives the same scores (CLAP's own cut is random).
window.sfxScore = async url => {
  const ctx = new OfflineAudioContext(1, 1, 48000);
  const buf = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
  let x = buf.getChannelData(0);
  if (buf.numberOfChannels > 1) { x = new Float32Array(x); for (let c = 1; c < buf.numberOfChannels; c++) { const y = buf.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] += y[i]; } for (let i = 0; i < x.length; i++) x[i] /= buf.numberOfChannels; }
  let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v));
  if (peak === 0) return { silent: true, seconds: buf.duration };
  const n = ${WINDOW} * 48000;
  let at = x.findIndex(v => Math.abs(v) >= peak / 100);
  if (x.length - at < n) at = Math.max(0, x.length - n);
  const audio = x.subarray(at, at + n);
  const inputs = await window.processor(audio);
  const out = await window.model({ ...window.text, ...inputs });
  const l = Array.from(out.logits_per_audio.data), m = Math.max(...l), e = l.map(v => Math.exp(v - m)), s = e.reduce((a, b) => a + b, 0);
  return { probs: e.map(v => v / s), seconds: buf.duration, from: at / 48000 };
};
</script>`;

// files: sound paths or folders. want: lines that describe the sound asked for, in English; not: sounds it could be
// mistaken for. Returns { device, dtype, labels, sounds: [{ file, seconds, score, result, top, probs }] }, best first.
export async function checkSounds(paths, { want = [], not = [], chromePath, cpu = false, log = () => {} } = {}) {
  want = want.map(s => s.trim()).filter(Boolean);
  if (!want.length) throw new Error('sfx needs --want "<the sound, in English>", such as --want "a coin dropped on a wooden table"');
  const files = audioFiles(paths);
  if (!files.length) throw new Error('no sound files found in ' + paths.join(', '));
  const rivals = rivalsFor(want, not.map(s => s.trim()).filter(Boolean));
  const labels = [...want, ...rivals];
  const serve = path => {
    const i = /^\/sound\/(\d+)$/.exec(path)?.[1];
    return i !== undefined && files[i] ? [readFileSync(files[i]), AUDIO[extname(files[i]).toLowerCase()]] : null;
  };
  const { page: tab, close, base } = await modelPage(PAGE, { ready: 'sfxSetup', serve, chromePath, log });
  try {
    const how = await tab.evaluate(`window.sfxSetup(${cpu})`);
    await tab.evaluate(`window.sfxLabels(${JSON.stringify(labels)})`);
    const sounds = [];
    for (const [i, file] of files.entries()) {
      let r;
      try { r = await tab.evaluate(`window.sfxScore('${base}/sound/${i}')`); }
      catch (e) { sounds.push({ file, error: String(e.message || e).split('\n')[0], score: 0, result: 'error' }); continue; }
      if (r.silent) { sounds.push({ file, seconds: r.seconds, score: 0, result: 'silent' }); continue; }
      const v = verdict(r.probs, want.length);
      sounds.push({ file, seconds: r.seconds, ...v, label: labels[v.top], probs: Object.fromEntries(labels.map((l, k) => [l, r.probs[k]])) });
    }
    sounds.sort((a, b) => b.score - a.score);
    return { ...how, labels, want, rivals, sounds };
  } finally { await close(); }
}
