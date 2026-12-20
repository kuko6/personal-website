<script lang="ts">
  import "../app.css";
  import type { Snippet } from "svelte";
  import { createChickenEasterEgg } from "./chickenEasterEgg.svelte.js";

  let { children }: { children: Snippet } = $props();

  const {
    state: chicken,
    elements: chickenElements,
    trackCursor,
    handleKeydown,
    popChicken,
    forgetCursor,
  } = createChickenEasterEgg();
</script>

<svelte:head>
  <link rel="preload" href="/images/chicken-pop.svg" as="image" />
</svelte:head>

<svelte:window
  onpointermove={trackCursor}
  onkeydown={handleKeydown}
  onblur={forgetCursor}
/>

{@render children()}

{#if chicken.phase === "jumping" || chicken.phase === "following" || chicken.phase === "popping"}
  <button
    bind:this={chickenElements.follower}
    class="chicken-follower"
    class:chicken-jumping={chicken.phase === "jumping"}
    style:transform={`translate3d(${chicken.position.x}px, ${chicken.position.y}px, 0)`}
    aria-label="Send the chicken home"
    title="Click to send me home"
    onclick={popChicken}
  >
    {#if chicken.phase === "popping"}
      <span class="chicken-pop-sprite" aria-hidden="true"></span>
    {:else}
      <span class="chicken-hop">
        <span
          class="chicken-sprite"
          class:chicken-moving={chicken.moving}
          style:--chicken-sprite={`url("${chicken.sprite}")`}
          style:transform={`scaleX(${chicken.facing})`}
        ></span>
      </span>
    {/if}
  </button>
{/if}

<style>
  /* Shared with the ChickenRun trigger on the Projects page. */
  :global(.chicken-project) {
    display: inline-block;
    position: relative;
  }

  :global(.chicken-peek) {
    background: none;
    border: 0;
    bottom: calc(100% - 5px);
    cursor: pointer;
    height: 26px;
    left: calc(100% - 24px);
    overflow: hidden;
    padding: 0;
    position: absolute;
    width: 40px;
    z-index: 2;
  }

  :global(.chicken-peek:focus-visible),
  :global(.chicken-follower:focus-visible) {
    border-radius: 4px;
    outline: 2px solid currentColor;
    outline-offset: 2px;
  }

  :global(.chicken-sprite) {
    background-image: var(--chicken-sprite, url("/images/chickens/chicken.png"));
    background-position: 0 -120px;
    background-repeat: no-repeat;
    background-size: 160px 240px;
    display: block;
    height: 40px;
    image-rendering: pixelated;
    width: 40px;
  }

  :global(.chicken-peek .chicken-sprite) {
    animation: chicken-peek 260ms ease-out both;
    transform: translateY(8px);
  }

  @keyframes -global-chicken-peek {
    from {
      transform: translateY(26px);
    }

    to {
      transform: translateY(8px);
    }
  }

  :global(.chicken-follower) {
    background: none;
    border: 0;
    cursor: pointer;
    height: 40px;
    left: 0;
    padding: 0;
    position: fixed;
    top: 0;
    width: 40px;
    z-index: 50;
  }

  :global(.chicken-hop) {
    display: block;
  }

  :global(.chicken-follower .chicken-sprite:not(.chicken-moving)) {
    background-position: 0 0;
  }

  :global(.chicken-jumping .chicken-hop) {
    animation: chicken-jump 420ms ease-out both;
  }

  :global(.chicken-moving) {
    animation: chicken-run 200ms steps(2) infinite;
  }

  .chicken-pop-sprite {
    background: url("/images/chicken-pop.svg") no-repeat 0 0 / 160px 40px;
    display: block;
    width: 40px;
    height: 40px;
    image-rendering: pixelated;
    animation: chicken-pop 320ms steps(1) both;
  }

  @keyframes -global-chicken-pop {
    0% {
      background-position: 0 0;
    }

    25% {
      background-position: -40px 0;
    }

    50% {
      background-position: -80px 0;
    }

    75%,
    100% {
      background-position: -120px 0;
    }
  }

  @keyframes -global-chicken-run {
    to {
      background-position: -80px -120px;
    }
  }

  @keyframes -global-chicken-jump {
    0%,
    100% {
      transform: translateY(0);
    }

    45% {
      transform: translateY(-32px);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    :global(.chicken-peek .chicken-sprite),
    :global(.chicken-jumping .chicken-hop),
    .chicken-pop-sprite,
    :global(.chicken-moving) {
      animation: none;
    }
  }
</style>
