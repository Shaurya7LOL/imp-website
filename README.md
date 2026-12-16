# Misthi's birthday surprise — plain HTML, CSS, and JavaScript

This folder is a standalone best-friend birthday site. It has no React, bundler, or third-party JavaScript packages. Open it through a local web server or host it as a static website.

## Add your media

Drop image, video, and audio files anywhere inside `media/`. Names do not need to follow a pattern. Supported file extensions are `.jpg`, `.jpeg`, `.png`, `.gif`, `.webp`, `.avif`, `.svg`, `.mp3`, `.m4a`, `.wav`, `.ogg`, `.aac`, `.flac`, `.opus`, `.mp4`, `.m4v`, `.webm`, `.mov`, and `.ogv`.

The browser can discover files automatically when the web server shows a directory listing for `media/`. For static hosts that hide directory listings, regenerate the file index after adding or removing assets:

```sh
node generate-media-manifest.js
```

The site shows every image in the memory collage, keeps at least 13 cards with flower placeholders when fewer images are present, adds all audio files to the playlist, and uses the first video file for the birthday message. Files are sorted by path. It scans nested folders too.

## Run locally

On Windows, double-click `run-site.bat`. It indexes the media folder, starts the site, and opens the default browser. Keep the terminal window open while using the site. Node.js must be installed.

## Publish on GitHub Pages

Copy the contents of this folder into the repository root or its `docs/` folder. Run `node generate-media-manifest.js` after adding media, then commit and push the changes. In the repository, open **Settings → Pages**, select **Deploy from a branch**, choose your branch and publishing folder, then save. The included `404.html` keeps the page routes working on refresh. GitHub Pages sites are public, so publish only media you are comfortable sharing.

Or, from this folder, start any static web server and open its local address. For example, if Python is installed:

```sh
python -m http.server 8000
```

Then visit `http://localhost:8000`. Browser security prevents a static page opened directly as a `file://` URL from listing folder contents.

The included `404.html` supports the site's page routes on hosts such as GitHub Pages. Otherwise, configure the host to serve `index.html` for routes like `/letter` and `/wish`.
