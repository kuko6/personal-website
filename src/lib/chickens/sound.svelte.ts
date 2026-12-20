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
  output.onstatechange = () => (blocked = output.state !== "running");

  const clucks = new Map<string, AudioBuffer>();
  for (const path of new Set(Object.values(BREEDS).map(({ sound }) => sound))) {
    // The farm works without sounds too.
    loadCluck(path).catch(() => {});
  }

  async function loadCluck(path: string) {
    const response = await fetch(path);
    clucks.set(path, await output.decodeAudioData(await response.arrayBuffer()));
  }

  function unlock() {
    // Fails when the click also leaves the page.
    if (blocked) output.resume().catch(() => {});
  }

  function toggle() {
    muted = on;
    volume.gain.value = muted ? 0 : VOLUME;
    unlock();
  }

  function play(breed: Breed) {
    const buffer = clucks.get(BREEDS[breed].sound);
    // Sounds started while the output is blocked would all play at once after unlocking it.
    if (!buffer || output.state !== "running") return;
    const player = new AudioBufferSourceNode(output, { buffer });
    player.connect(volume);
    player.start();
  }

  // The first click also unlocks the output, so its cluck has to wait for that.
  function playClicked(breed: Breed) {
    output
      .resume()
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
    close: () => output.close(),
  };
}
