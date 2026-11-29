<script lang="ts">
  import { onMount } from "svelte";
  import AlbumCover from "../../../../components/AlbumCover.svelte";
  import Breadcrumb from "../../../../components/Breadcrumb.svelte";
  import {
    fetchMusic,
    playKey,
    relativeTime,
    type MusicOverview,
  } from "#lib/music.ts";
  import type { PageData } from "./$types";

  let { data }: { data: PageData } = $props();
  let music = $derived(data.music);
  // Kept through a failed refresh, so the page doesn't empty out.
  let overview = $derived(
    data.music.status === "ready" ? data.music.value : null,
  );
  const featured = $derived(overview?.featured ?? null);
  let now = $state(Date.now());
  let refreshing = $state(false);

  async function refresh() {
    if (refreshing) return;
    refreshing = true;
    music = await fetchMusic<MusicOverview>("/api/music/overview");
    if (music.status === "ready") overview = music.value;
    now = Date.now();
    refreshing = false;
  }

  onMount(() => {
    const timer = window.setInterval(() => {
      now = Date.now();
      if (document.visibilityState === "visible") void refresh();
    }, 60_000);
    return () => window.clearInterval(timer);
  });
</script>

<svelte:head>
  <title>Music | jpovinec.me</title>
  <meta
    name="description"
    content="What I'm listening to and a musicwall of recently played songs."
  />
</svelte:head>

<div class="music-page">
  <div class="flex items-center justify-between gap-5">
    <Breadcrumb parent={{ href: "/garden", label: "Garden" }} current="Music" />
    <a class="text-link" href="/garden/music/wall">[Musicwall]</a>
  </div>
  {#if music.status === "error"}
    <p class="mt-5 leading-[1.75] text-gray-500 dark:text-gray-400" role="status">
      {music.message}
      <button
        class="text-link disabled:cursor-wait disabled:opacity-60"
        onclick={refresh}
        disabled={refreshing}
      >
        [Try again]
      </button>
    </p>
  {/if}

  {#if featured}
    <section
      class="mt-5 flex items-start gap-4"
      aria-label={featured.isPlaying ? "Now listening" : "Last listened"}
    >
      <div class="featured-cover aspect-square shrink-0">
        <AlbumCover
          image={featured.image}
          alt={`${featured.album || featured.name} cover`}
          loading="eager"
        />
      </div>
      <div class="featured-details py-0.5 flex min-w-0 flex-col justify-between gap-1">
        <p class="featured-label text-[11px] leading-none tracking-[0.12em] text-gray-500 uppercase dark:text-gray-400">
          {#if featured.isPlaying}
            <span class="mr-1.5 inline-block size-2 rounded-full bg-indigo-500" aria-hidden="true"></span>
            Now listening
          {:else}
            Last listened
            {#if featured.playedAt}
              <span class="px-1 leading-none" aria-hidden="true">-</span>
              <time datetime={new Date(featured.playedAt).toISOString()}>
                {relativeTime(featured.playedAt, now)}
              </time>
            {/if}
          {/if}
        </p>
        <h2 class="track-name leading-tight">
          <a
            class="text-link"
            href={featured.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            [{featured.name}]
          </a>
        </h2>
        <p class="featured-artist artist track-name text-base leading-tight text-gray-500 dark:text-gray-400">
          {featured.artist}
          {#if featured.album}
            <span class="px-1.5 leading-tight" aria-hidden="true">-</span>
            {featured.album}
          {/if}
        </p>
      </div>
    </section>
  {:else if music.status !== "error"}
    <p class="mt-5 text-gray-500 dark:text-gray-400">
      {music.status === "unconfigured"
        ? "Listening history will be here soon."
        : "No listening history yet."}
    </p>
  {/if}

  {#if overview?.recent.length}
    <section class="mt-5" aria-labelledby="recent-heading">
      <h2 id="recent-heading">Recently played</h2>
      <ul class="mt-3 list-none p-0">
        {#each overview.recent as track (playKey(track))}
          <li class="recent-track grid items-center gap-x-3 border-t border-gray-200 py-1 first:border-t-0 dark:border-stone-700">
            <div class="recent-cover">
              <AlbumCover image={track.image} alt="" />
            </div>
            <div>
              <p class="track-name">
                <a
                  class="text-link"
                  href={track.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  [{track.name}]
                </a>
              </p>
              <p class="artist text-base leading-normal text-gray-500 dark:text-gray-400">{track.artist}</p>
            </div>
            {#if track.playedAt}
              <time
                class="played-at text-sm leading-normal whitespace-nowrap text-gray-500 dark:text-gray-400"
                datetime={new Date(track.playedAt).toISOString()}
              >
                {relativeTime(track.playedAt, now)}
              </time>
            {/if}
          </li>
        {/each}
      </ul>

      <a
        class="text-link mt-5 inline-block"
        href={overview.profileUrl}
        target="_blank"
        rel="noopener noreferrer">[More on Last.fm]</a
      >
    </section>
  {/if}
</div>

<style>
  .music-page {
    --featured-cover-size: 80px;
    --recent-cover-size: 36px;
  }

  .featured-cover {
    width: var(--featured-cover-size);
    flex-basis: var(--featured-cover-size);
  }

  .featured-details {
    min-height: var(--featured-cover-size);
  }

  /* Trim the space around the glyphs so the text lines up with the cover edges. */
  .featured-label {
    text-box: trim-start cap alphabetic;
  }

  .featured-artist {
    text-box: trim-end cap alphabetic;
  }

  .recent-track {
    grid-template-columns: var(--recent-cover-size) minmax(0, 1fr) auto;
  }

  .recent-cover {
    width: var(--recent-cover-size);
    height: var(--recent-cover-size);
  }

  .track-name {
    overflow-wrap: anywhere;
  }

  @media (max-width: 480px) {
    .music-page {
      --featured-cover-size: 72px;
      --recent-cover-size: 32px;
    }

    .artist {
      font-size: 14px;
    }

    .played-at {
      font-size: 12px;
    }
  }
</style>
