<script lang="ts">
  import { onDestroy } from "svelte";
  import Seo from "../../../components/Seo.svelte";
  import { getChickenEasterEgg } from "../../chickenEasterEgg.svelte.js";

  const {
    state: chicken,
    elements: chickenElements,
    peekChicken,
    hidePeek,
    releaseChicken,
    hideChicken,
  } = getChickenEasterEgg();

  onDestroy(() => {
    if (chicken.phase === "peeking") hideChicken();
  });

  type Project = {
    name: string;
    description: string;
    ref: string;
    used_tech: string[];
    open_source: boolean;
  };

  const project: Project[] = [
    {
      name: "Outliner",
      description: `A desktop app for outlining and measuring organoids, spheroids and other objects in multichannel
      microscopy images. Objects can be outlined by hand, with a few clicks using a segmentation model, or automatically
      across all images.`,
      ref: "https://github.com/kuko6/outliner",
      used_tech: ["Electron", "React", "TypeScript", "deck.gl"],
      open_source: true,
    },
    {
      name: "Microscopy Image Viewer",
      description: `A desktop app for viewing, annotating and segmenting large microscopy images, both brightfield and
      multichannel fluorescence. It supports a range of image formats, side-by-side comparison of multiple images,
      and segmentation of nuclei.`,
      ref: "https://github.com/kuko6/wsi-viewer",
      used_tech: ["Electron", "React", "TypeScript", "Viv", "Python", "OpenSlide"],
      open_source: true,
    },
    {
      name: "TMA-Analysis",
      description: `A pipeline for processing tissue microarrays (TMAs) imaged with immunofluorescence,
      IHC and H&E. It extracts individual cores, aligns the matching modalities, cleans up the
      fluorescence signal, segments cells and measures marker intensities.`,
      ref: "javascript:void(0)",
      used_tech: ["Python", "StarDist"],
      open_source: false,
    },
    {
      name: "ChickenRun",
      description: `A simple multiplayer game where up to 6 players race as chickens, jumping and gliding over
      obstacles. Players can also chat and cluck at each other along the way.`,
      ref: "https://github.com/kuko6/chickens",
      used_tech: ["Deno", "JavaScript", "WebSockets", "Docker"],
      open_source: true,
    },
    {
      name: "Simple Pixelart Filter",
      description:
        "A Gradio app that allows you to pixelate images, quantize colors and display color palettes.",
      ref: "https://github.com/kuko6/pixel-filter",
      used_tech: ["Python", "OpenCV", "Gradio"],
      open_source: true,
    },
    {
      name: "Advent of Code",
      description: "My solutions for Advent of Code 🎄.",
      ref: "https://github.com/kuko6/advent-of-code",
      used_tech: ["Deno", "TypeScript"],
      open_source: true,
    },
    {
      name: "Click Correction",
      description: `A method for segmentation of vestibular schwannomas from brain MRI scans. It is based on an
      auxiliary correction network, which utilises user-defined clicks to refine inaccurate segmentations.`,
      ref: "https://github.com/kuko6/click-correction",
      used_tech: ["Pytorch", "OpenCV", "AzureML", "Docker"],
      open_source: true,
    },
    {
      name: "Style Transfer",
      description: `Implementation of style transfer using Adaptive Instance Normalization (AdaIN) with a VGG-19-based
      architecture, trained on WikiArt and COCO datasets.`,
      ref: "https://github.com/kuko6/style-transfer",
      used_tech: ["Pytorch", "Gradio"],
      open_source: true,
    },
    {
      name: "Various Computer Vision Assignments",
      description: `A collection of various computer vision assignments, including contour analysis, image correction,
      segmentation and classification.`,
      ref: "https://github.com/kuko6/cv-assignments",
      used_tech: ["Pytorch", "OpenCV"],
      open_source: true,
    },
    {
      name: "Rezervi",
      description: `A mobile app for managing room reservations. It allows users to view, create, and edit reservations,
      as well as list new rooms. The app also includes a custom chat service for direct communication between
      users and room owners.`,
      ref: "https://github.com/mtaa-rezervi",
      used_tech: [
        "Node.js",
        "MongoDB",
        "Express",
        "React-native",
        "Expo",
        "WebSockets",
      ],
      open_source: true,
    },
    {
      name: "Application for Management of Scientific Research Projects",
      description: `A team project for the Slovak Center of Scientific and Technical Information. The application aimed
      to improve registration, monitoring, and overall management of research projects. Our team contributed to both
      the frontend and backend development of the application.`,
      ref: "javascript:void(0)",
      used_tech: [
        "Node.js",
        "React",
        "Next.js",
        "Django",
        "PostgreSQL",
        "Docker",
      ],
      open_source: false,
    },
  ];
</script>

<Seo
  title="Projects"
  description="Projects by Jakub Povinec: desktop apps for microscopy images, medical image segmentation, computer vision, web apps and a multiplayer chicken game."
/>
<div class="space-y-5">
  <h1>
    <span class="rotated-underline" style="--underline-angle: 1deg; --underline-offset: -8px">Projects</span>
  </h1>
  <div class="flex flex-col gap-3">
    <ul class="list-disc mx-6 space-y-2">
      {#each project as p}
        <li>
          {#if p.open_source}
            {#if p.name === "ChickenRun"}
              <span
                class="chicken-project"
                onpointerenter={peekChicken}
                onpointerleave={hidePeek}
                onfocusin={peekChicken}
                onfocusout={hidePeek}
              >
                <a
                  bind:this={chickenElements.link}
                  class="text-link"
                  href={p.ref}
                >
                  [{p.name}]
                </a>
                {#if chicken.phase === "peeking"}
                  <button
                    class="chicken-peek"
                    aria-label="Let the chicken out"
                    title="Click to let me out! Click me again or press Escape to send me home."
                    onclick={releaseChicken}
                  >
                    <span
                      class="chicken-sprite"
                      style:--chicken-sprite={`url("${chicken.sprite}")`}
                      aria-hidden="true"
                    ></span>
                  </button>
                {/if}
              </span>
            {:else}
              <a class="text-link" href={p.ref}>
                [{p.name}]
              </a>
            {/if}
          {:else}
            <span class="text-slate-400 dark:text-slate-300"
              >[{p.name}] <span class="">(closed source)</span></span
            >
          {/if}
          <span>- {p.description}</span>
        </li>
      {/each}
    </ul>
  </div>
</div>
