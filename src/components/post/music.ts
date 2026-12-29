// The music under a moving post. It is made here, note by note, so nobody owns
// it and no website can mute the video for it. The same length always gives the
// same music.

const RATE = 48_000;
/** D, B minor, G and A, each with soft extra notes. Numbers are semitones from the D below middle C. */
const CHORDS = [[-12, 0, 7, 14, 16], [-15, -3, 4, 12, 14], [-19, -5, 2, 11, 14], [-17, -5, 2, 9, 14]];
/** Only notes that sound good over every chord. */
const TUNE = [12, 16, 19, 21, 24, 21, 19, 16];
const STEP = 0.36;

const pitch = (note: number) => 146.83 * 2 ** (note / 12);

/** A room for the notes to ring in, from noise that is the same every time. */
function room(sound: BaseAudioContext): AudioBuffer {
  const echo = sound.createBuffer(2, RATE * 1.8, RATE);
  let seed = 7;
  for (let side = 0; side < 2; side += 1) {
    const data = echo.getChannelData(side);
    for (let at = 0; at < data.length; at += 1) {
      seed = (seed * 16_807) % 2_147_483_647;
      data[at] = (seed / 1_073_741_823 - 1) * (1 - at / data.length) ** 3;
    }
  }
  return echo;
}

/**
 * Calm music for a video of this length, fading in and out.
 * @param bells when something new appears in the video, in seconds
 */
export async function makeMusic(seconds: number, bells: number[]): Promise<AudioBuffer> {
  const sound = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE);
  const out = sound.createGain();
  out.gain.setValueAtTime(0, 0);
  out.gain.linearRampToValueAtTime(1.8, 0.4);
  out.gain.setValueAtTime(1.8, seconds - 1.8);
  out.gain.linearRampToValueAtTime(0, seconds);
  // Keeps loud moments from crackling on a small speaker.
  const limit = sound.createDynamicsCompressor();
  out.connect(limit).connect(sound.destination);
  const echo = sound.createConvolver();
  echo.buffer = room(sound);
  const wet = sound.createGain();
  wet.gain.value = 0.35;
  echo.connect(wet).connect(out);

  const play = (note: number, at: number, loud: number, rise: number, length: number, kind: OscillatorType, side = 0) => {
    if (at >= seconds) return;
    const tone = sound.createOscillator();
    const level = sound.createGain();
    const place = sound.createStereoPanner();
    tone.type = kind;
    tone.frequency.value = pitch(note);
    place.pan.value = side;
    level.gain.setValueAtTime(0, at);
    level.gain.linearRampToValueAtTime(loud, at + rise);
    level.gain.setTargetAtTime(0, at + rise, length / 4);
    tone.connect(level).connect(place);
    place.connect(out);
    place.connect(echo);
    tone.start(at);
    tone.stop(at + rise + length * 1.5);
  };

  const chordSeconds = STEP * 8;
  for (let bar = 0; bar * chordSeconds < seconds; bar += 1) {
    const start = bar * chordSeconds;
    CHORDS[bar % CHORDS.length].forEach((note, at) => play(note, start, at ? 0.055 : 0.13, 0.7, chordSeconds * 1.3, at ? "triangle" : "sine", (at - 2) * 0.3));
    // A small plucked tune, with a high quiet note inside each one, like a santoor.
    TUNE.forEach((note, at) => {
      if (bar === 0 && at < 2) return;
      const time = start + at * STEP;
      const loud = at % 4 === 0 ? 0.13 : 0.08;
      play(note, time, loud, 0.008, 1.1, "sine", at % 2 ? 0.35 : -0.35);
      play(note + 12, time, loud * 0.3, 0.004, 0.5, "sine", at % 2 ? 0.35 : -0.35);
    });
  }
  for (const at of bells) for (const [note, loud] of [[24, 0.09], [31, 0.05]]) play(note, at, loud, 0.01, 2, "sine");
  return sound.startRendering();
}
