// Saves a few pictures from a video so you can check every scene without rendering it all.
//   npm run frames -- arm          14 pictures, evenly spread
//   npm run frames -- arm 30       30 pictures
//   npm run frames -- arm 4.2 9    only the pictures at 4.2 and 9 seconds
import {mkdirSync, rmSync} from 'node:fs';
import {bundle} from '@remotion/bundler';
import {openBrowser, renderStill, selectComposition} from '@remotion/renderer';

const [id, ...rest] = process.argv.slice(2);
if (!id) throw new Error('Which video? For example: npm run frames -- arm');

const serveUrl = await bundle({entryPoint: 'src/index.ts'});
const options = {chromiumOptions: {gl: 'angle'}};
const browser = await openBrowser('chrome', options);
const composition = await selectComposition({serveUrl, id, puppeteerInstance: browser, ...options});
const seconds = composition.durationInFrames / composition.fps;
const numbers = rest.map(Number);
const count = numbers.length === 1 && Number.isInteger(numbers[0]) && numbers[0] > 1 ? numbers[0] : 14;
const times = numbers.length > 1 || (numbers.length === 1 && count !== numbers[0]) ? numbers : Array.from({length: count}, (_, i) => ((i + 0.5) / count) * seconds);

const folder = `out/frames/${id}`;
rmSync(folder, {recursive: true, force: true});
mkdirSync(folder, {recursive: true});
const queue = times.map((t, i) => ({t, i}));
const worker = async () => {
  for (let job = queue.shift(); job; job = queue.shift()) {
    const frame = Math.min(composition.durationInFrames - 1, Math.round(job.t * composition.fps));
    const output = `${folder}/${String(job.i + 1).padStart(2, '0')}.png`;
    await renderStill({serveUrl, composition, frame, output, scale: 0.5, puppeteerInstance: browser, ...options});
  }
};
await Promise.all(Array.from({length: 4}, worker));
await browser.close({silent: true});
console.log(`${times.length} pictures in ${folder}: ${times.map((t) => `${t.toFixed(1)}s`).join(', ')}`);
