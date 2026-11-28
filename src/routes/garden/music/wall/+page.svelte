<script lang="ts">
  import { onMount, untrack } from "svelte";
  import AlbumCover from "../../../../components/AlbumCover.svelte";
  import {
    appendTracks,
    playKey,
    relativeTime,
    trackId,
    type MusicFeed,
  } from "$lib/music";
  import type { PageData } from "./$types";

  let { data }: { data: PageData } = $props();
  const initial = untrack(() => data.feed);
  let tracks = $state(initial.wallTracks);
  let nextCursor = $state(initial.nextCursor);
  let playingId = $state(
    initial.nowPlaying ? trackId(initial.nowPlaying) : null,
  );
  let loading = $state(false);
  let error = $state(initial.message ?? "");
  let nearBottom = $state(false);
  let duplicateBatches = $state(0);
  let sentinel = $state<HTMLDivElement>();
  let now = $state(Date.now());
  // A song can have several tiles, so only highlight its most recent one.
  const playingIndex = $derived(
    tracks.findIndex((track) => trackId(track) === playingId),
  );
  let disposed = false;
  let request: AbortController | null = null;
  let refreshRequest: AbortController | null = null;

  $effect(() => {
    tracks = data.feed.wallTracks;
    nextCursor = data.feed.nextCursor;
    playingId = data.feed.nowPlaying ? trackId(data.feed.nowPlaying) : null;
    error = data.feed.message ?? "";
    duplicateBatches = 0;
  });

  async function loadMore() {
    if (loading || !nextCursor || disposed) return;
    loading = true;
    error = "";
    const cursor = nextCursor;
    request = new AbortController();
    try {
      const query = new URLSearchParams({ view: "wall", cursor });
      const response = await fetch(`/api/music?${query}`, {
        signal: request.signal,
      });
      const result = await response.json();
      if (disposed) return;
      if (!response.ok) throw new Error(result.message);
      const feed = result as MusicFeed;
      if (feed.nextCursor === cursor)
        throw new Error("The archive could not advance. Try again.");
      const updated = appendTracks(tracks, feed.wallTracks);
      duplicateBatches =
        updated.length === tracks.length ? duplicateBatches + 1 : 0;
      tracks = updated;
      nextCursor = feed.nextCursor;
    } catch (cause) {
      if (!disposed)
        error =
          cause instanceof Error
            ? cause.message
            : "Older songs couldn't be loaded.";
    } finally {
      if (!disposed) loading = false;
    }
  }

  function retry() {
    duplicateBatches = 0;
    void loadMore();
  }

  $effect(() => {
    if (nearBottom && nextCursor && !loading && !error && duplicateBatches < 3)
      void loadMore();
  });

  onMount(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        nearBottom = entry.isIntersecting;
      },
      { rootMargin: "400px" },
    );
    if (sentinel) observer.observe(sentinel);
    const timer = window.setInterval(async () => {
      now = Date.now();
      if (document.visibilityState !== "visible") return;
      refreshRequest?.abort();
      refreshRequest = new AbortController();
      try {
        const response = await fetch("/api/music?view=overview", {
          signal: refreshRequest.signal,
        });
        if (!response.ok) throw new Error("Unavailable");
        const feed = (await response.json()) as MusicFeed;
        if (!disposed)
          playingId = feed.nowPlaying ? trackId(feed.nowPlaying) : null;
      } catch {
        if (!disposed) playingId = null;
      }
    }, 60_000);
    return () => {
      disposed = true;
      observer.disconnect();
      window.clearInterval(timer);
      request?.abort();
      refreshRequest?.abort();
    };
  });
</script>

<svelte:head>
  <title>Musicwall | jpovinec.me</title>
  <meta
    name="description"
    content="A wall of the songs I've been listening to, newest first."
  />
</svelte:head>

<div class="song-wall" aria-label="Songs, most recently listened first">
  {#each tracks as track, index (playKey(track))}
    {@const playing = index === playingIndex}
    <a
      class="song"
      class:is-playing={playing}
      href={track.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${track.name} by ${track.artist}${playing ? ", now listening" : `, ${relativeTime(track.playedAt, now)}`}`}
    >
      <AlbumCover image={track.image} loading={index < 6 ? "eager" : "lazy"} />
      <div class="song-details" aria-hidden="true">
        <p class="song-name">{track.name}</p>
        <p class="song-artist">{track.artist}</p>
        <p class="song-time">
          {playing ? "Now listening" : relativeTime(track.playedAt, now)}
        </p>
      </div>
    </a>
  {/each}
</div>

<div
  class="archive-status"
  bind:this={sentinel}
  aria-live="polite"
  aria-busy={loading}
>
  {#if error}
    <p>{error}</p>
    {#if nextCursor}
      <button class="text-link" onclick={retry}> [Try again] </button>
    {:else}
      <a class="text-link" href="/garden/music/wall" data-sveltekit-reload>
        [Try again]
      </a>
    {/if}
  {:else if loading}
    <p>Loading older songs…</p>
  {:else if nextCursor}
    <button class="text-link" onclick={retry}>[Load older songs]</button>
  {:else if tracks.length}
    <p>You've reached the beginning of this listening history.</p>
  {:else}
    <p>
      {data.feed.source === "unconfigured"
        ? "Listening history will be here soon."
        : "No songs to show yet."}
    </p>
  {/if}
</div>

<style>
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
