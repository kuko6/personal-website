import { SITE_URL } from "#lib/site.ts";

export const prerender = true;

// Only the file names are used, the pages are never loaded.
const pages = Object.keys(import.meta.glob("/src/routes/**/+page*.svelte"));

// "/src/routes/(site)/garden/chickens/+page@.svelte" -> "/garden/chickens"
function pathOf(file: string): string {
  const path = file
    .replace("/src/routes", "")
    .replace(/\/\+page[^/]*$/, "")
    .replace(/\/\([^/]+\)/g, "");
  if (path.includes("[")) throw new Error(`List the URLs of ${path} in the sitemap explicitly`);
  return path || "/";
}

export function GET() {
  const urls = pages
    .map(pathOf)
    .sort()
    .map((path) => `  <url><loc>${new URL(path, SITE_URL).href}</loc></url>`)
    .join("\n");

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`,
    { headers: { "Content-Type": "application/xml" } },
  );
}
