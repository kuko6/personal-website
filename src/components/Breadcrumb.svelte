<script lang="ts">
  let { parent, current }: {
    parent: { href: string; label: string };
    current: string;
  } = $props();
</script>

<nav class="flex items-center gap-2 text-base" aria-label="Breadcrumb">
  <a href={parent.href} class="text-link">[{parent.label}]</a>
  <span class="font-plex font-medium" aria-hidden="true">/</span>
  <h1 class="font-plex text-base leading-7 font-medium">{current}</h1>
</nav>
