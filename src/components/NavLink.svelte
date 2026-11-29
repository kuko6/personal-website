<script lang="ts">
  import { page } from "$app/state";

  let { path, label }: { path: string; label: string } = $props();
  const exact = $derived(page.url.pathname === path);
  // Sections stay highlighted on their subpages.
  const active = $derived(
    exact || (path !== "/" && page.url.pathname.startsWith(`${path}/`)),
  );
</script>

<a
  class={`flex flex-col justify-center p-1 font-medium hover:bg-indigo-500 hover:text-white rounded ${active ? "underline underline-offset-4 decoration-3 decoration-indigo-400 hover:decoration-indigo-500" : ""}`}
  href={path}
  aria-current={exact ? "page" : active ? "true" : undefined}
>
  {label}
</a>
