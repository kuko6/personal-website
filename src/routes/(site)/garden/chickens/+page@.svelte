<script lang="ts">
  import { onMount } from "svelte";
  import { runFarm, SKY_COLOR } from "#lib/chickens/farm.ts";
  import { openSound } from "#lib/chickens/sound.svelte.ts";

  let farm: HTMLElement;
  let canvas: HTMLCanvasElement;
  let sound = $state.raw<ReturnType<typeof openSound>>();
  let failed = $state(false);
  let canFullscreen = $state(false);
  let fullscreenElement = $state<Element | null>(null);
  let resting = $state(false);
  let restTimer: ReturnType<typeof setTimeout> | undefined;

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
    runFarm(canvas, opened.play, leaving.signal).catch(() => (failed = true));

    return () => {
      leaving.abort();
      void opened.close();
      clearTimeout(restTimer);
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
  onpointerdown={wake}
  onclick={() => sound?.unlock()}
/>
<svelte:document bind:fullscreenElement />

<main
  class="chicken-farm"
  class:resting
  style:background={SKY_COLOR}
  bind:this={farm}
>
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
  canvas {
    display: block;
    width: 100%;
    height: 100%;
    image-rendering: pixelated;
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
    color: var(--color-gray-700);
  }
  /* The sky stays light in the dark theme. */
  .text-link:not(:hover) {
    color: var(--color-indigo-700);
  }
  .resting .controls:not(:has(:focus-visible)) {
    opacity: 0;
  }
  .resting .controls:not(:has(:focus-visible)) .text-link {
    pointer-events: none;
  }
</style>
