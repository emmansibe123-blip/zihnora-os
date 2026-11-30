import fs from 'fs';
import path from 'path';
import { build } from 'esbuild';

const root = process.cwd();
const distAssetsDir = path.join(root, 'dist', 'assets');

const cssFile = fs
  .readdirSync(distAssetsDir)
  .find((f) => f.endsWith('.css'));

if (!cssFile) {
  throw new Error('Compiled CSS not found in dist/assets. Run vite build first.');
}

const cssContent = fs.readFileSync(path.join(distAssetsDir, cssFile), 'utf8');
const iconSvg = fs.readFileSync(path.join(root, 'public', 'icon.svg'), 'utf8');
const iconDataUri = `data:image/svg+xml;utf8,${encodeURIComponent(iconSvg)}`;

const result = await build({
  entryPoints: [path.join(root, 'src', 'standalone-entry.tsx')],
  bundle: true,
  minify: true,
  format: 'iife',
  jsx: 'automatic',
  target: ['es2020'],
  define: {
    'process.env.NODE_ENV': '"production"',
  },
  write: false,
});

const jsBundle = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#080d18" />
    <link rel="icon" type="image/svg+xml" href="${iconDataUri}" />
    <title>ZIHNORA — Offline Focus, Salah & Academic OS</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Hind+Siliguri:wght@400;500;600;700&family=JetBrains+Mono:wght@500;700&family=Noto+Sans+Bengali:wght@400;500;600;700;800&family=Outfit:wght@500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
      rel="stylesheet"
    />
    <style>${cssContent}</style>
  </head>
  <body>
    <div id="root"></div>
    <script>${jsBundle}</script>
  </body>
</html>`;

fs.writeFileSync(path.join(root, 'public', 'zihnora-offline.html'), html, 'utf8');
const distDir = path.join(root, 'dist');
if (fs.existsSync(distDir)) {
  fs.writeFileSync(path.join(distDir, 'zihnora-offline.html'), html, 'utf8');
}
console.log(
  `Built public/zihnora-offline.html & dist/zihnora-offline.html (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB)`
);

