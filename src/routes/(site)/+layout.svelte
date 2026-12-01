<script lang="ts">
  import type { ComponentProps, Snippet } from "svelte";
  import Navigation from "../../components/Navigation.svelte";
  import { Confetti } from "svelte-confetti";

  let { children }: { children: Snippet } = $props();

  type Effect = ComponentProps<typeof Confetti>;

  const party: Effect = {
    x: [-5, 5],
    y: [0, 0.1],
    delay: [0, 10000],
    duration: 6800,
    amount: 310,
    iterationCount: "infinite",
    fallDistance: "120vh",
  };
  const birthday: Effect = { ...party, iterationCount: 2 };
  const snow: Effect = {
    ...party,
    rounded: true,
    duration: 9000,
    colorArray: ["#b9ecff", "#9ae4ff", "#e3f7ff"],
    amount: 100,
    fallDistance: "100vh",
  };

  const today = new Date();
  const isBirthday = today.getMonth() === 9 && today.getDate() === 27;
  // in winter months the effect is snow, and it starts switched on
  const winterMonths = new Set([11, 0, 1]);
  const season =
    winterMonths.has(today.getMonth())
      ? { emoji: "☃️", effect: snow, startsOn: false }
      : { emoji: "🎉", effect: party, startsOn: false };

  let effectOn = $state(season.startsOn);
  let revealed = $state(false);
  const showButton = $derived(effectOn || revealed);
  const effect = $derived(
    effectOn ? season.effect : isBirthday ? birthday : null,
  );

  function toggleEffect() {
    effectOn = !effectOn;
    // Keep the button under the cursor until the pointer leaves
    revealed = true;
  }

  let revealTimeout: ReturnType<typeof setTimeout> | undefined;
  function handleMouseEnter() {
    revealTimeout = setTimeout(() => (revealed = true), 2500);
  }

  function handleMouseLeave() {
    clearTimeout(revealTimeout);
    revealed = false;
  }
</script>

<div class="flex flex-col min-h-screen mx-auto w-full px-4 md:px-0 md:max-w-3xl">
  <header>
    <Navigation />
  </header>

  <main class="grow pt-4 md:pt-8">
    {#if effect}
      {#key effect}
        <div class="confetti">
          <Confetti {...effect} disableForReducedMotion />
        </div>
      {/key}
    {/if}
    {@render children()}
  </main>

  <footer class="pb-10 pt-16 h-full w-full leading-7">
    <div
      class="container mx-auto flex items-center justify-center text-gray-400 dark:text-gray-500"
      role="group"
      onmouseenter={handleMouseEnter}
      onmouseleave={handleMouseLeave}
    >
      <a
        class="hover-rotated-underline text-sm"
        href="https://github.com/kuko6/personal-website"
      >
        made by Jakub Povinec,
      </a>

      <div class="pl-1 text-sm flex items-center h-5">
        {#if showButton}
          <button
            class={effectOn ? "motion-safe:animate-wiggle" : ""}
            onclick={toggleEffect}
            style="line-height: 1;"
          >
            {season.emoji}
          </button>
        {:else}
          <span>{today.getFullYear()}</span>
        {/if}
      </div>
    </div>
  </footer>
</div>

<style>
  @reference "../../app.css";

  .hover-rotated-underline {
    @apply relative;
  }
  .hover-rotated-underline::after {
    @apply absolute left-0 bottom-[-1px] w-full h-[2px] bg-current
           opacity-0;
    content: "";
    transform: rotate(0.5deg);
    transform-origin: left bottom;
  }
  .hover-rotated-underline:hover::after {
    @apply opacity-100 text-indigo-400;
  }

  .confetti {
    position: fixed;
    top: -50px;
    left: 0;
    height: 100vh;
    width: 100vw;
    display: flex;
    justify-content: center;
    overflow: hidden;
    pointer-events: none;
  }
</style>
