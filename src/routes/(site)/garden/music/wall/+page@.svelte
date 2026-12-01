<script lang="ts">
  import { onMount } from "svelte";
  import AlbumCover from "../../../../../components/AlbumCover.svelte";
  import Breadcrumb from "../../../../../components/Breadcrumb.svelte";
  import LightModeButton from "../../../../../components/LightModeButton.svelte";
  import DarkModeButton from "../../../../../components/DarkModeButton.svelte";
  import {
    fetchMusic,
    mergeRepeats,
    MUSIC_UNAVAILABLE,
    playKey,
    relativeTime,
    withNewest,
    type MusicPage,
  } from "#lib/music.ts";
  import type { PageData } from "./$types";

  let { data }: { data: PageData } = $props();
  const initial = $derived(
    data.music.status === "ready" ? data.music.value : null,
  );
  let tracks = $derived(initial?.tracks ?? []);
  const tiles = $derived(mergeRepeats(tracks));
  let nextCursor = $derived(initial?.nextCursor ?? null);
  let failed = $derived(data.music.status === "error");
  let loading = $state(false);
  let nearBottom = $state(false);
  let now = $state(Date.now());

  // Only shown at the end of the wall, where the last song is the first one tracked.
  const since = $derived(tracks.at(-1)?.playedAt);
  const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "long" });

  async function loadMore() {
    if (loading || !nextCursor) return;
    loading = true;
    failed = false;
    const query = new URLSearchParams({ cursor: nextCursor });
    const result = await fetchMusic<MusicPage>(`/api/music/wall?${query}`);
    if (result.status === "ready") {
      tracks = [...tracks, ...result.value.tracks];
      nextCursor = result.value.nextCursor;
    } else {
      failed = true;
    }
    loading = false;
  }

  async function refresh() {
    const result = await fetchMusic<MusicPage>("/api/music/wall");
    if (result.status === "ready") tracks = withNewest(result.value.tracks, tracks);
  }

  function watchBottom(node: HTMLElement) {
    const observer = new IntersectionObserver(
      ([entry]) => (nearBottom = entry.isIntersecting),
      { rootMargin: "400px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }

  $effect(() => {
    if (nearBottom && nextCursor && !loading && !failed) void loadMore();
  });

  onMount(() => {
    const timer = window.setInterval(() => {
      now = Date.now();
      if (document.visibilityState === "visible") void refresh();
    }, 60_000);
    return () => window.clearInterval(timer);
  });
</script>

<svelte:head>
  <title>Musicwall | jpovinec.me</title>
  <meta
    name="description"
    content="A wall of the songs I've been listening to, newest first."
  />
</svelte:head>

<header class="wall-header">
  <Breadcrumb
    parent={{ href: "/garden/music", label: "Music" }}
    current="Musicwall"
  />
  <div class="flex items-center gap-2" role="group" aria-label="Color theme">
    <LightModeButton />
    <DarkModeButton />
  </div>
</header>

<main>
  <div class="song-wall" aria-label="Songs, most recently listened first">
    {#each tiles as track, index (playKey(track))}
      {@const playing = track.playedAt === null}
      {@const time = track.playedAt === null ? "Now listening" : relativeTime(track.playedAt, now)}
      <a
        class="song"
        class:is-playing={playing}
        href={track.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${track.name} by ${track.artist}, ${time}`}
      >
        <AlbumCover image={track.image} loading={index < 6 ? "eager" : "lazy"} />
        <div class="song-details" aria-hidden="true">
          <p class="song-name">{track.name}</p>
          <p class="song-artist">{track.artist}</p>
          <p class="song-time">{time}</p>
        </div>
      </a>
    {/each}
  </div>

  <div
    class="archive-status"
    {@attach watchBottom}
    aria-live="polite"
    aria-busy={loading}
  >
    {#if failed}
      <p>{MUSIC_UNAVAILABLE}</p>
      {#if nextCursor}
        <button class="text-link" onclick={loadMore}>[Try again]</button>
      {:else}
        <a class="text-link" href="/garden/music/wall" data-sveltekit-reload>
          [Try again]
        </a>
      {/if}
    {:else if loading}
      <p>Loading older songs…</p>
    {:else if nextCursor}
      <button class="text-link" onclick={loadMore}>[Load older songs]</button>
    {:else if tracks.length}
      <p>
        That's as far back as my
        <a class="text-link" href="https://open.spotify.com" target="_blank" rel="noopener noreferrer">[Spotify]</a>
        history goes{#if since}, tracked since <time datetime={new Date(since).toISOString()}>{dateFormat.format(since)}</time>{/if}.
      </p>
    {:else}
      <p>
        {data.music.status === "unconfigured"
          ? "Listening history will be here soon."
          : "No songs to show yet."}
      </p>
    {/if}
  </div>
</main>

<style>
  .wall-header {
    position: sticky;
    top: 0;
    z-index: 10;
    min-height: 48px;
    padding: 6px 12px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 4px 16px;
    background: var(--color-soft-beige, #fffefb);
  }
  :global(.dark) .wall-header {
    background: var(--color-stone-800);
  }
  .song-wall {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 3px;
    padding: 3px;
  }
  .song {
    display: block;
    position: relative;
    aspect-ratio: 1;
    overflow: hidden;
    min-width: 0;
  }
  .song.is-playing::after {
    content: "";
    position: absolute;
    inset: 0;
    border: 3px solid var(--color-indigo-500);
    pointer-events: none;
  }
  .song:focus-visible {
    outline: 3px solid white;
    outline-offset: -6px;
  }
  .song-details {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    padding: 14px;
    color: white;
    background: rgb(0 0 0 / 78%);
    opacity: 0;
    transition: opacity 120ms ease;
    pointer-events: none;
  }
  .song:hover .song-details,
  .song:focus-visible .song-details {
    opacity: 1;
  }
  .song-name {
    font-weight: 500;
    font-size: 16px;
    line-height: 1.35;
  }
  .song-artist {
    font-size: 14px;
    line-height: 1.4;
    margin-top: 3px;
  }
  .song-time {
    font-size: 12px;
    line-height: 1.4;
    color: var(--color-gray-300);
    margin-top: 6px;
  }
  .archive-status {
    min-height: 72px;
    padding: 24px 16px;
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    color: var(--color-gray-500);
    font-size: 14px;
    text-align: center;
  }
  :global(.dark) .archive-status {
    color: var(--color-gray-400);
  }
  @media (min-width: 1920px) {
    .song-wall {
      grid-template-columns: repeat(8, minmax(0, 1fr));
    }
  }
  @media (max-width: 1024px) {
    .song-wall {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
  }
  @media (max-width: 640px) {
    .song-wall {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .song-details {
      padding: 8px;
    }
    .song-name {
      font-size: 12px;
    }
    .song-artist {
      font-size: 11px;
    }
    .song-time {
      font-size: 10px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .song-details {
      transition: none;
    }
  }
</style>
