// The opening motif is D–A–E. Shorter confirmations borrow its intervals.
// Each voice is [MIDI note, onset in seconds, decay constant, gain].
const designs = {
  launch: {duration:.68, space:.18, lift:.035, voices:[[62,0,.13,.086],[69,.10,.14,.074],[76,.215,.165,.062]]},
  start: {duration:.29, space:.11, lift:.025, voices:[[62,0,.059,.074],[69,.058,.068,.061]]},
  ready: {duration:.34, space:.13, lift:.02, voices:[[69,0,.07,.078],[76,.063,.078,.057]]},
  resume: {duration:.26, space:.08, lift:.017, voices:[[64,0,.052,.059],[69,.046,.065,.052]]},
  pause: {duration:.19, space:.05, lift:-.036, voices:[[62,0,.047,.061],[57,.031,.047,.037]]},
  saved: {duration:.40, space:.15, lift:.018, voices:[[66,0,.088,.083],[74,.090,.096,.071]]},
  badge: {duration:.84, space:.21, lift:.028, voices:[[62,0,.16,.086],[69,.090,.15,.076],[76,.192,.15,.067],[78,.306,.17,.055],[74,.397,.16,.071]]},
  photo: {duration:.16, space:.05, lift:-.032, voices:[[74,0,.025,.048],[81,.032,.029,.035]]},
  select: {duration:.068, space:0, lift:-.09, voices:[[66,0,.016,.047]]},
  open: {duration:.115, space:.035, lift:.072, voices:[[69,0,.025,.054]]},
  step: {duration:.081, space:0, lift:-.085, voices:[[57,0,.02,.046]]},
};

const tau = 2 * Math.PI;
const clamp = value => Math.max(0, Math.min(1, value));
const ease = value => value * value * (3 - 2 * value);

export function renderCue(name, sampleRate) {
  if (!Object.hasOwn(designs, name)) return;
  const {duration, space, lift, voices} = designs[name];
  const frames = Math.round(duration * sampleRate);
  const dry = new Float32Array(frames);
  for (const [note, offset, decay, gain] of voices) {
    const start = Math.round(offset * sampleRate);
    const frequency = 440 * 2 ** ((note - 69) / 12);
    const attack = Math.min(.017, decay * .42);
    for (let frame = start; frame < frames; frame++) {
      const time = (frame - start) / sampleRate;
      const fade = ease(clamp(time / attack)) * Math.exp(-time / decay);
      if (time > attack && fade < .0003) break;
      const phase = tau * frequency * (time + lift * (1 - Math.exp(-42 * time)) / 42);
      const shimmer = Math.exp(-time / (decay * .42));
      const tone = .86 * Math.sin(phase + .16 * shimmer * Math.sin(phase * 2)) +
        shimmer * (.12 * Math.sin(phase * 2.003) + .04 * Math.sin(phase * 3.016));
      dry[frame] += gain * fade * tone;
    }
  }
  const left = new Float32Array(frames), right = new Float32Array(frames);
  const [leftEcho,rightEcho,leftTail,rightTail] = [.038,.051,.087,.109].map(time=>Math.round(time*sampleRate));
  const release = Math.max(1, Math.round(Math.min(.035, duration / 4) * sampleRate));
  for (let frame = 0; frame < frames; frame++) {
    const end = ease(clamp((frames - 1 - frame) / release));
    left[frame] = end * (dry[frame] + space * (.68 * (dry[frame-leftEcho]??0) + .32 * (dry[frame-leftTail]??0)));
    right[frame] = end * (dry[frame] + space * (.68 * (dry[frame-rightEcho]??0) + .32 * (dry[frame-rightTail]??0)));
  }
  return [left, right];
}
