import { readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const mediaDirectory = path.join(root, 'media');
const supported = {
  images: new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.avif', '.svg']),
  videos: new Set(['.mp4', '.m4v', '.webm', '.mov', '.ogv']),
  audio: new Set(['.mp3', '.m4a', '.wav', '.ogg', '.aac', '.flac', '.opus']),
};
const files = { images: [], videos: [], audio: [] };

async function collect(directory, relative = '') {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const childRelative = relative ? `${relative}/${entry.name}` : entry.name;
    const childPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      await collect(childPath, childRelative);
      continue;
    }
    if (!entry.isFile()) continue;
    const extension = path.extname(entry.name).toLowerCase();
    const category = Object.keys(supported).find((key) => supported[key].has(extension));
    if (category) files[category].push(childRelative.split(path.sep).join('/'));
  }
}

await collect(mediaDirectory);
for (const items of Object.values(files)) items.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
await writeFile(path.join(mediaDirectory, 'manifest.json'), `${JSON.stringify(files, null, 2)}\n`, 'utf8');
console.log(`Indexed ${files.images.length} images, ${files.audio.length} audio files, and ${files.videos.length} videos.`);
