<script lang="ts">
  import Seo from "../../components/Seo.svelte";
  import { SITE_NAME, SITE_URL } from "#lib/site.ts";

  const profiles = [
    { label: "GitHub", href: "https://github.com/kuko6" },
    { label: "Mastodon", href: "https://mas.to/@kuko6" },
    // { label: "Bluesky", href: "https://bsky.app/profile/kuko6.bsky.social" },
    { label: "LinkedIn", href: "https://www.linkedin.com/in/jakub-povinec/" },
  ];

  const person = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: SITE_NAME,
    url: SITE_URL,
    jobTitle: "Research Engineer",
    homeLocation: { "@type": "Place", name: "Bratislava, Slovakia" },
    sameAs: profiles.map(({ href }) => href),
  };
</script>

<Seo
  description="Jakub Povinec is a software engineer from Bratislava, Slovakia, building tools and pipelines for analysing biomedical data in cancer research."
/>
<svelte:head>
  {@html `<script type="application/ld+json">${JSON.stringify(person)}<\/script>`}
</svelte:head>

<div class="space-y-6">
  <div class="space-y-3">
    <h1>
      Hi, I'm <span class="rotated-underline" style="--underline-angle: -2deg; --underline-offset: -2px">Jakub</span> 👋
    </h1>
    <p class="leading-7">a software engineer from Bratislava, Slovakia.</p>
  </div>
  <div class="space-y-3">
    <h2>About me</h2>
    <div class="space-y-3">
      <p class="leading-7">
        I'm currently working as a research engineer in cancer biology, where I
        develop tools and pipelines for analysing biomedical data. I mostly work
        with Python, R and JavaScript, but I also enjoy experimenting with new
        languages and building full-stack projects in my free time.
      </p>
      <p class="leading-7">
        Outside of coding, I like visiting art galleries, playing tennis,
        skiing, and hiking.
      </p>
      <!-- <br /> -->
      <p class="leading-7">
        You can find me on:
        {#each profiles as { label, href }}
          <a {href} class="text-link">[{label}]</a>{" "}
        {/each}
      </p>
    </div>
  </div>
  <div class="space-y-3">
    <h2 class="">Featured Projects</h2>
    <ul class="list-disc mx-6">
      <li class="pb-1">
        <a class="text-link" href="https://www.github.com/kuko6/outliner">
          [Outliner]
        </a>
        <span>
          - An Electron app for outlining and measuring objects in microscopy images.
        </span>
      </li>
      <li>
        <a class="text-link" href="https://www.github.com/kuko6/click-correction">
          [Click Correction]
        </a>
        <span>
          - A two-stage segmentation method where an initial network is refined
          using user clicks through an auxiliary correction network.
        </span>
      </li>
      <li>
        <a
          class="text-link"
          href="https://www.github.com/kuko6/style-transfer"
        >
          [Style Transfer]
        </a>
        <span>
          - A Pytorch implementation of style transfer based on Adaptive
          Instance Normalization.
        </span>
      </li>
    </ul>
  </div>
</div>
