<script lang="ts">
  import { onMount } from "svelte";
  import { daytimeAt } from "#lib/chickens/daytime.ts";
  import { runFarm } from "#lib/chickens/farm.ts";
  import { openSound, type Sound } from "#lib/chickens/sound.svelte.ts";

  let farm: HTMLElement;
  let canvas: HTMLCanvasElement;
  let sound = $state.raw<Sound>();
  let failed = $state(false);
  let canFullscreen = $state(false);
  let fullscreenElement = $state<Element | null>(null);
  let resting = $state(false);
  let night = $state(false);
  let restTimer: ReturnType<typeof setTimeout> | undefined;

  // Night once the fade into it is halfway, so the links switch with the sky.
  function nightOf(date: Date) {
    const { from, to, mix } = daytimeAt(date);
    return (mix < 0.5 ? from : to) === "night";
  }

  function wake() {
    resting = false;
    clearTimeout(restTimer);
    restTimer = setTimeout(() => (resting = true), 2500);
  }

  function toggleFullscreen() {
    if (fullscreenElement) void document.exitFullscreen();
    else void farm.requestFullscreen();
  }

  onMount(() => {
    const leaving = new AbortController();
    const opened = openSound();
    sound = opened;
    canFullscreen = document.fullscreenEnabled;
    wake();
    // Stage mix changes on the minute.
    night = nightOf(new Date());
    const nightTimer = setInterval(() => (night = nightOf(new Date())), 1000);
    runFarm(canvas, opened, leaving.signal).catch(() => (failed = true));

    return () => {
      leaving.abort();
      void opened.close();
      clearTimeout(restTimer);
      clearInterval(nightTimer);
    };
  });
</script>

<svelte:head>
  <title>Chickens | jpovinec.me</title>
  <meta
    name="description"
    content="A small farm with chickens to keep on your second monitor."
  />
</svelte:head>

<svelte:window
  onpointermove={wake}
  onpointerdown={() => {
    wake();
    sound?.unlock();
  }}
  onclick={() => sound?.unlock()}
/>
<svelte:document bind:fullscreenElement />

<main class="chicken-farm" class:resting class:night bind:this={farm}>
  <!-- svelte-ignore a11y_no_interactive_element_to_noninteractive_role -->
  <canvas
    bind:this={canvas}
    role="img"
    aria-label="A pixel art farm where chickens walk around and peck at the ground"
  ></canvas>
  <div class="controls">
    <a class="text-link" href="/garden">[Garden]</a>
    <div class="flex gap-3">
      <button class="text-link" onclick={() => sound?.toggle()}>
        {sound?.on ? "[Turn off sound]" : "[Turn on sound]"}
      </button>
      {#if canFullscreen}
        <button class="text-link" onclick={toggleFullscreen}>
          {fullscreenElement ? "[Exit fullscreen]" : "[Fullscreen]"}
        </button>
      {/if}
    </div>
  </div>
  {#if failed}
    <p class="failed">
      The farm couldn't be loaded.
      <a class="text-link" href="/garden/chickens" data-sveltekit-reload>[Try again]</a>
    </p>
  {/if}
</main>

<style>
  /* The site keeps room for a scrollbar. This page never scrolls and fills the whole window. */
  :global(html:has(.chicken-farm)) {
    scrollbar-gutter: auto;
  }
  .chicken-farm {
    position: fixed;
    inset: 0;
  }
  .chicken-farm.resting {
    cursor: none;
  }
  /* Wins over the inline cursor the farm sets. */
  .chicken-farm.resting canvas {
    cursor: none !important;
  }
  canvas {
    display: block;
    width: 100%;
    height: 100%;
    image-rendering: pixelated;
    touch-action: pinch-zoom;
    -webkit-user-select: none;
    user-select: none;
  }
  .controls {
    position: absolute;
    top: 12px;
    left: 16px;
    right: 16px;
    display: flex;
    justify-content: space-between;
    pointer-events: none;
    transition: opacity 300ms ease;
  }
  .controls .text-link {
    pointer-events: auto;
  }
  .failed {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }
  /* Light on the day skies, dark on the night one. */
  .controls .text-link {
    color: var(--color-indigo-700);
    background: rgb(255 254 251 / 85%);
  }
  .night .controls .text-link {
    color: rgb(132 120 229);
    background: rgb(57 61 60 / 85%);
  }
  /* A tap counts as hover on touch screens and sticks until the next tap elsewhere. */
  @media (hover: hover) {
    .controls .text-link:hover {
      color: white;
      background: var(--color-indigo-500);
    }
  }
  .resting .controls:not(:has(:focus-visible)) {
    opacity: 0;
  }
  .resting .controls:not(:has(:focus-visible)) .text-link {
    pointer-events: none;
  }
</style>
