<script lang="ts">
  import { page } from "$app/state";
  import { SITE_NAME, SITE_URL } from "#lib/site.ts";

  // Without a title, the page is named after the site.
  let { title, description }: { title?: string; description: string } = $props();

  const fullTitle = $derived(title ? `${title} | ${SITE_NAME}` : SITE_NAME);

  // Always the main domain, so the www copy and query strings don't count as separate pages.
  const url = $derived(new URL(page.url.pathname, SITE_URL).href);
</script>

<svelte:head>
  <title>{fullTitle}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href={url} />

  <meta property="og:type" content="website" />
  <meta property="og:site_name" content={SITE_NAME} />
  <meta property="og:title" content={fullTitle} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content={url} />
  <meta name="twitter:card" content="summary" />
</svelte:head>
