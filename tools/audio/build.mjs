// Turns every source in tools/audio/sources/ into public/assets/audio/<name>.m4a.
// Uses only macOS afconvert plus Node: no other dependencies.
//   mono -> trim silence -> normalise -> 50 ms fade-out -> AAC in .m4a
// Run: npm run audio
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, 'sources');
const OUT = join(here, '..', '..', 'public', 'assets', 'audio');

const RATE = 44100;
const TARGET_RMS_DB = -18; // loudness target: RMS of the trimmed clip, dBFS
const PEAK_CEIL_DB = -1; // never louder than this peak, dBFS
const SILENCE_DB = -50; // below this a sample counts as silence when trimming
const PAD_S = 0.01; // keep a little room around the first and last sound
const FADE_S = 0.05; // default fade-out of the last 50 ms, against a click
const FADE_IN_S = 0.003; // a few ms in front of a cut, against a click; not long enough to soften a bang
const HOP_S = 0.01; // step when searching for the loudest window
const CRACK = 0.25; // a crack is a sample above this share of the window's peak
const BITRATE = 64000; // AAC-LC, mono
const LOOP_BITRATE = 80000; // AAC-LC, stereo, for a loop

// Output name -> { file, and optionally:
//   length:  keep only this many seconds, the window with the highest RMS (default: the whole clip)
//   start:   with length, start the window here (s, in the trimmed clip) instead of searching for it
//   fadeOut: seconds of fade-out at the end (default 0.05)
//   snap:    false keeps `start` exactly, instead of moving it to the first crack (for a voice)
//   fadeIn:  seconds of fade-in at the start (default 0.003 for a window; a whole clip has none unless it asks)
//   loop:    { start, length, join } a stereo loop: `length` seconds from `start` (s, in the file),
//            its first `join` seconds mixed with what follows its end, so that the end runs
//            into the start without a click; bitrate in `bitrate` (default LOOP_BITRATE) }
// Add the next sounds here.
const SOUNDS = {
  firecracker: {
    file: '867807__cat-fox_alex__firecrackers-crackling.wav',
    length: 2,
    fadeOut: 0.3,
  },
  // The dancer's 闪身步!: from the first syllable, after the "sh" burst at 3.3 s, to just before the music hit at 4.35 s of the
  // clip, which has music under it. The 0.85-2.5 s before it is a low steady tone, not the shout.
  shout: {
    file: 'shan-shen-bu.mp3',
    start: 3.45,
    length: 0.85,
    snap: false,
    fadeIn: 0.01,
    fadeOut: 0.06,
  },
  // Background music: "Chinese Lunar New Year". 128 BPM, so a bar is 1.875 s; the music repeats every
  // 60 s (32 bars; checked by correlation: it is the only repeat of the waveform), so the loop is
  // that long. It starts on a beat at 15.04 s, where the full-band section begins.
  music: {
    file: 'viacheslavstarostin-chinese-lunar-new-year-465871.mp3',
    loop: { start: 15.035, length: 60, join: 0.04 },
  },
  // The lion dance drums, about 177 BPM (a beat is 0.339 s, a bar 1.36 s). The loop starts on the hit
  // at 1.383 s, where the full drumming begins after a quiet intro, and ends 2 ms before the hit at
  // 8.197 s, five bars on. That hit follows a steady pattern, so the loop runs round into the opening
  // roll and never joins two rolls; the file's later rolls (from 9.9 s) are left out.
  lion: {
    file: '786494__youmightlikethis__muspubl_ext-drum_hawaii-chinese-new-year-dragon-dance-music_ymlt_none_17229516.wav',
    loop: { start: 1.381, length: 6.814, join: 0.008 },
  },
  // The fortune cylinder (签筒) rattling, 3.04 s of sticks knocking in bursts. It starts on the first rattle
  // (10 ms of digital silence trimmed) and ends in a decay that is silent from 2.95 s, with no separate last
  // stick. The shake lasts 1.2 s, so only its first part plays; the game fades it out when the result shows.
  shake: {
    file: 'qiuqian_shake_loop.wav',
  },
  // The gong when the fortune shows: one high strike, 3.66 s, whose tail the author cut off, so it ends at
  // -25 dB. It gets a 3 ms fade-in on the strike and a 0.4 s fade-out so it does not click.
  gong: {
    file: '130352__omachronic__high-gong.wav',
    fadeIn: 0.003,
    fadeOut: 0.4,
  },
};

const db = (x) => 20 * Math.log10(Math.max(x, 1e-9));

/** Reads the samples of a 32-bit float mono WAV written by afconvert. */
function readFloatWav(path) {
  const b = readFileSync(path);
  let p = 12;
  while (p + 8 <= b.length) {
    const id = b.toString('ascii', p, p + 4);
    const size = b.readUInt32LE(p + 4);
    if (id === 'data') {
      const n = Math.floor(Math.min(size, b.length - p - 8) / 4);
      const out = new Float32Array(n);
      for (let i = 0; i < n; i++) out[i] = b.readFloatLE(p + 8 + i * 4);
      return out;
    }
    p += 8 + size + (size & 1);
  }
  throw new Error(`no data chunk in ${path}`);
}

/** Writes 16-bit mono PCM WAV. */
function writePcmWav(path, s, channels = 1) {
  const b = Buffer.alloc(44 + s.length * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + s.length * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(channels, 22);
  b.writeUInt32LE(RATE, 24);
  b.writeUInt32LE(RATE * 2 * channels, 28);
  b.writeUInt16LE(2 * channels, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(s.length * 2, 40);
  for (let i = 0; i < s.length; i++) {
    b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s[i])) * 32767), 44 + i * 2);
  }
  writeFileSync(path, b);
}

function levels(s) {
  let peak = 0;
  let sum = 0;
  for (const v of s) {
    peak = Math.max(peak, Math.abs(v));
    sum += v * v;
  }
  return { peak: db(peak), rms: db(Math.sqrt(sum / Math.max(1, s.length))) };
}

const fmt = (l) => `peak ${l.peak.toFixed(1)} dBFS, RMS ${l.rms.toFixed(1)} dBFS`;

/** A stereo loop, see `loop` above. The end of the cut continues into its start. */
function buildLoop(name, file, { start, length, join: joinS, bitrate = LOOP_BITRATE }) {
  const wavIn = join(tmp, `${name}.stereo.f32.wav`);
  execFileSync('afconvert', [join(SRC, file), wavIn, '-f', 'WAVE', '-d', 'LEF32@44100', '-c', '2']);
  const src = readFloatWav(wavIn); // interleaved L R
  const from = Math.round(start * RATE);
  const frames = Math.round(length * RATE);
  const x = Math.round(joinS * RATE);
  if ((from + frames + x) * 2 > src.length) throw new Error(`${name}: the loop runs past the file`);
  const s = src.slice(from * 2, (from + frames) * 2);
  // The first `x` frames fade in from the music that follows the loop's end, so the end flows on.
  for (let i = 0; i < x; i++) {
    const a = i / x;
    for (let c = 0; c < 2; c++) {
      s[i * 2 + c] = s[i * 2 + c] * a + src[(from + frames + i) * 2 + c] * (1 - a);
    }
  }
  const l0 = levels(s);
  const gainDb = Math.min(TARGET_RMS_DB - l0.rms, PEAK_CEIL_DB - l0.peak);
  const g = 10 ** (gainDb / 20);
  for (let i = 0; i < s.length; i++) s[i] *= g;
  const wav = join(tmp, `${name}.wav`);
  writePcmWav(wav, s, 2);
  const out = join(OUT, `${name}.m4a`);
  execFileSync('afconvert', [
    wav,
    out,
    '-f',
    'm4af',
    '-d',
    `aac@${RATE}`,
    '-b',
    String(bitrate),
    '-s',
    '0',
  ]);
  console.log(
    `${basename(out)}: ${(frames / RATE).toFixed(2)} s stereo loop | before ${fmt(levels(src))} | after ${fmt(levels(s))} | gain ${gainDb.toFixed(1)} dB | starts ${start} s in the file`,
  );
}

mkdirSync(OUT, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'txaudio-'));
try {
  for (const [
    name,
    { file, length, start, fadeOut = FADE_S, snap = true, fadeIn, loop },
  ] of Object.entries(SOUNDS)) {
    if (loop) {
      buildLoop(name, file, loop);
      continue;
    }
    const mono = join(tmp, `${name}.f32.wav`);
    // Decode to mono 32-bit float at 44.1 kHz (afconvert mixes down and resamples).
    execFileSync('afconvert', [
      join(SRC, file),
      mono,
      '-f',
      'WAVE',
      '-d',
      'LEF32@44100',
      '-c',
      '1',
    ]);
    const raw = readFloatWav(mono);

    const thr = 10 ** (SILENCE_DB / 20);
    let a = 0;
    while (a < raw.length && Math.abs(raw[a]) < thr) a++;
    let z = raw.length;
    while (z > a && Math.abs(raw[z - 1]) < thr) z--;
    const pad = Math.round(PAD_S * RATE);
    let s = raw.slice(Math.max(0, a - pad), Math.min(raw.length, z + pad));
    let window = '';
    if (length && length * RATE < s.length) {
      const len = Math.round(length * RATE);
      const hop = Math.round(HOP_S * RATE);
      let from = Math.round((start ?? 0) * RATE);
      if (start === undefined) {
        // Sliding sum of squares: the window with the most energy is the densest, loudest one.
        let best = -1;
        let acc = 0;
        for (let i = 0; i < len; i++) acc += s[i] * s[i];
        for (let i = 0; i + len <= s.length; i += hop) {
          if (i > 0) {
            for (let k = i - hop; k < i; k++) acc -= s[k] * s[k];
            for (let k = i + len - hop; k < i + len; k++) acc += s[k] * s[k];
          }
          if (acc > best) {
            best = acc;
            from = i;
          }
        }
      }
      if (snap) {
        // Begin right on the first crack of the window, a few ms ahead of it.
        let wp = 0;
        for (let i = from; i < from + len; i++) wp = Math.max(wp, Math.abs(s[i]));
        let first = from;
        while (Math.abs(s[first]) < CRACK * wp) first++;
        from = Math.max(0, first - Math.round(0.004 * RATE));
      }
      s = s.slice(from, from + len);
      window = ` | window starts ${(from / RATE).toFixed(3)} s into the trimmed clip`;
    }
    // A window gets a few ms of fade-in by default; a whole clip only when it asks for one.
    if (fadeIn !== undefined || window) {
      const fin = Math.round((fadeIn ?? FADE_IN_S) * RATE);
      for (let i = 0; i < fin; i++) s[i] *= (i + 1) / fin;
    }

    const before = levels(raw);
    // Gain to the RMS target, limited so the peak stays under the ceiling.
    const l0 = levels(s);
    const gainDb = Math.min(TARGET_RMS_DB - l0.rms, PEAK_CEIL_DB - l0.peak);
    const g = 10 ** (gainDb / 20);
    for (let i = 0; i < s.length; i++) s[i] *= g;
    const fade = Math.min(s.length, Math.round(fadeOut * RATE));
    for (let i = 0; i < fade; i++) s[s.length - fade + i] *= 1 - (i + 1) / fade;

    const wav = join(tmp, `${name}.wav`);
    writePcmWav(wav, s);
    const out = join(OUT, `${name}.m4a`);
    execFileSync('afconvert', [
      wav,
      out,
      '-f',
      'm4af',
      '-d',
      `aac@${RATE}`,
      '-b',
      String(BITRATE),
      '-s',
      '0',
    ]);
    console.log(
      `${basename(out)}: ${(s.length / RATE).toFixed(2)} s | before ${fmt(before)} | after ${fmt(levels(s))} | gain ${gainDb.toFixed(1)} dB${window}`,
    );
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
