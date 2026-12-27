/**
 * Production build. Creates dist/weblab-flappy/ with
 *   weblab-flappy.js    the game as one ES module (code, styles and mascots), for embedding in a page
 *   weblab-flappy.d.ts  its types
 *   index.html       the game as a complete page in a single file; also opens by double-click
 * and refreshes the copy in integration/.
 */
import { build } from 'vite'
import { gzipSync } from 'node:zlib'
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const out = join(root, 'dist', 'weblab-flappy')
await rm(join(root, 'dist'), { recursive: true, force: true })
await mkdir(out, { recursive: true })

const bundle = async (entry) => {
  const result = await build({
    root, configFile: false, logLevel: 'warn',
    build: { write: false, target: 'es2022', assetsInlineLimit: 1e8, lib: { entry: join(root, entry), formats: ['es'], fileName: 'x' } },
  })
  return [result].flat()[0].output.find((o) => o.type === 'chunk').code
}
const [game, page] = await Promise.all([bundle('src/weblab-flappy/index.ts'), bundle('src/page.ts')])
await writeFile(join(out, 'weblab-flappy.js'), game)

// One self-contained declaration file, without the internal modules
await cp(join(root, 'src/arcade/types.ts'), join(out, 'weblab-flappy.d.ts'))
await writeFile(join(out, 'weblab-flappy.d.ts'), (await readFile(join(out, 'weblab-flappy.d.ts'), 'utf8')) + '\nexport declare const createGame: CreateGame\nexport default createGame\n')

const fontPath = './node_modules/@fontsource-variable/inter-tight/files/inter-tight-latin-wght-normal.woff2'
const font = (await readFile(join(root, fontPath))).toString('base64')
const html = (await readFile(join(root, 'index.html'), 'utf8'))
  .replace(fontPath, () => `data:font/woff2;base64,${font}`)
  .replace(/<script type="module" src="\/src\/page.ts"><\/script>/, () => `<script type="module">${page.replaceAll('</script', '<\\/script')}</script>`)
if (html.includes('/src/') || html.includes('node_modules')) throw new Error('index.html still refers to source files')
await writeFile(join(out, 'index.html'), html)

for (const f of ['weblab-flappy.js', 'index.html']) {
  const b = await readFile(join(out, f))
  console.log(`dist/weblab-flappy/${f}  ${(b.length / 1024).toFixed(0)} KB, ${(gzipSync(b).length / 1024).toFixed(0)} KB compressed`)
}

// what gets copied into the website is always the latest build
const site = join(root, 'integration/new-files/src/games/weblab-flappy')
await mkdir(site, { recursive: true })
for (const f of ['weblab-flappy.js', 'weblab-flappy.d.ts']) await cp(join(out, f), join(site, f))
