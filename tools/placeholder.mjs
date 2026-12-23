// A page for the time before the app exists: a closed curtain. Written to dist/, with our own tables beside it.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';

mkdirSync('dist', { recursive: true });
cpSync('public', 'dist', { recursive: true });
writeFileSync('dist/index.html', `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Object Lesson</title>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-content: center; text-align: center; color: #f7e3b5; font: 700 1.2rem/1.5 Georgia, serif;
    background: repeating-linear-gradient(90deg, #5c0f1e 0 28px, #7a1528 28px 52px, #8f1c32 52px 60px); }
  h1 { font-size: clamp(2.4rem, 10vw, 5rem); margin: 0; }
</style>
<h1>Object Lesson</h1>
<p>The curtain opens soon.</p>
</html>
`);
