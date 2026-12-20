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

  const players = new Set<AudioBufferSourceNode>();
  const clucks = new Map<string, AudioBuffer>();
  for (const path of new Set(Object.values(BREEDS).map(({ sound }) => sound))) {
    // The farm works without sounds too.
    loadCluck(path).catch(() => {});
  }

  async function loadCluck(path: string) {
    const response = await fetch(path);
    clucks.set(path, await output.decodeAudioData(await response.arrayBuffer()));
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
    output
      .resume()
      .then(() => play(breed))
      .catch(() => {});
  }

  return {
    get on() {
      return on;
    },
    unlock: update,
    toggle,
    play,
    playClicked,
    close() {
      document.removeEventListener("visibilitychange", update);
      return output.close();
    },
  };
}
