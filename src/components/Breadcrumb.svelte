<script lang="ts">
  let { parent, current }: {
    parent: { href: string; label: string };
    current: string;
  } = $props();
</script>

<nav class="breadcrumb font-plex text-base" aria-label="Breadcrumb">
  <a href={parent.href} class="text-link">[{parent.label}]</a>
  <span class="font-plex font-medium" aria-hidden="true">/</span>
  <h1 class="font-plex text-base font-medium">
    <span class="font-plex">{current}</span>
  </h1>
</nav>

<style>
  .breadcrumb {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .rotated-underline {
    position: relative;
  }

  .rotated-underline::after {
    position: absolute;
    left: 0;
    bottom: -3px;
    width: 100%;
    height: 4px;
    background: var(--color-indigo-400);
    content: "";
    transform: rotate(-2deg);
    transform-origin: right bottom;
  }
</style>
