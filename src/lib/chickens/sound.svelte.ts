import { BREEDS, type Breed } from "./flock.ts";

const VOLUME = 0.4;

export type Sound = ReturnType<typeof openSound>;

// Browsers block the sound until the first click on the page. One shared output has to be unlocked
// only once, while Safari would block every new audio element again.
export function openSound() {
  const output = new AudioContext();
  const volume = new GainNode(output, { gain: VOLUME });
  volume.connect(output.destination);

  let blocked = $state(output.state !== "running");
  let muted = $state(false);
  const on = $derived(!blocked && !muted);
  // iOS rejects decodeAudioData while the output is suspended, so decoding waits for the first tap.
  const waiting: (() => void)[] = [];
  output.onstatechange = () => {
    blocked = output.state !== "running";
    if (output.state === "running") waiting.splice(0).forEach((done) => done());
  };

  const players = new Set<AudioBufferSourceNode>();
  const clucks = new Map<string, AudioBuffer>();
  const loading = new Map<string, Promise<void>>();
  for (const path of new Set(Object.values(BREEDS).map(({ sound }) => sound))) {
    // The farm works without sounds too.
    const job = loadCluck(path);
    loading.set(path, job);
    job.catch(() => {});
  }

  function whenRunning() {
    if (output.state === "running") return Promise.resolve();
    return new Promise<void>((resolve) => {
      if (output.state === "running") resolve();
      else waiting.push(resolve);
    });
  }

  async function loadCluck(path: string) {
    const response = await fetch(path);
    const bytes = await response.arrayBuffer();
    await whenRunning();
    clucks.set(path, await output.decodeAudioData(bytes));
  }

  // A running output keeps the computer awake, even when it's silent.
  function update() {
    const change = muted || document.hidden ? output.suspend() : output.resume();
    // Fails when the click also leaves the page.
    change.catch(() => {});
  }
  document.addEventListener("visibilitychange", update);

  function toggle() {
    muted = on;
    // Suspended sounds would finish after the sound is turned on again.
    if (muted) players.forEach((player) => player.stop());
    update();
    if (!muted) prime();
  }

  // iOS stays quiet until a buffer is started in the same turn as the tap. resume() alone is not enough.
  function prime() {
    try {
      const buffer = output.createBuffer(1, 1, output.sampleRate || 44100);
      const player = new AudioBufferSourceNode(output, { buffer });
      player.connect(output.destination);
      player.start();
    } catch {
      // Rejected when this runs outside a tap.
    }
  }

  function unlock() {
    hearOnSilentPhone();
    update();
    if (!muted && !document.hidden) prime();
  }

  function play(breed: Breed) {
    const buffer = clucks.get(BREEDS[breed].sound);
    // Sounds started while the output is blocked would all play at once after unlocking it.
    if (!buffer || output.state !== "running") return;
    const player = new AudioBufferSourceNode(output, { buffer });
    player.connect(volume);
    player.onended = () => players.delete(player);
    players.add(player);
    player.start();
  }

  // The first click also unlocks the output, so its cluck has to wait for that.
  function playClicked(breed: Breed) {
    if (muted) return;
    unlock();
    (loading.get(BREEDS[breed].sound) ?? Promise.resolve())
      .then(() => play(breed))
      .catch(() => {});
  }

  return {
    get on() {
      return on;
    },
    unlock,
    toggle,
    play,
    playClicked,
    close() {
      document.removeEventListener("visibilitychange", update);
      waiting.splice(0);
      return output.close();
    },
  };
}

interface NavigatorWithSession extends Navigator {
  audioSession?: { type: string };
}

// A silenced phone plays no web audio until the page sets its audio session.
function hearOnSilentPhone() {
  const session = (navigator as NavigatorWithSession).audioSession;
  if (session) session.type = "playback";
}
