export async function loadImage(path: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = path;
  await image.decode();
  return image;
}

export async function loadAll<K extends string, T>(
  names: readonly K[],
  load: (name: K) => Promise<T>,
) {
  const entries = names.map(async (name) => [name, await load(name)]);
  return Object.fromEntries(await Promise.all(entries)) as Record<K, T>;
}
