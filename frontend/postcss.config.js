import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { compile } from 'tailwindcss'
import autoprefixer from 'autoprefixer'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

function collectSourceFiles(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      collectSourceFiles(full, files)
    } else if (/\.(tsx?|jsx?|html)$/.test(entry.name)) {
      files.push(full)
    }
  }
  return files
}

function extractCandidates(files) {
  const candidates = new Set()
  const tokenRegex = /[A-Za-z0-9_:\-\/\[\].%#()]+/g
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8')
    for (const match of text.matchAll(tokenRegex)) {
      candidates.add(match[0])
    }
  }
  return Array.from(candidates)
}

function tailwindV4Plugin() {
  return {
    postcssPlugin: 'tailwindcss-v4-local',
    async Once(root, { result, postcss }) {
      const cssInput = root.toString()
      if (
        !cssInput.includes('@import "tailwindcss"') &&
        !cssInput.includes("@import 'tailwindcss'") &&
        !cssInput.includes('@tailwind utilities')
      ) {
        return
      }
      const fromFile = result.opts.from || path.join(__dirname, 'src', 'index.css')
      const base = path.dirname(fromFile)
      const compiler = await compile(cssInput, {
        base,
        loadStylesheet: async (id, stylesheetBase) => {
          const resolved =
            id === 'tailwindcss'
              ? path.join(__dirname, 'node_modules', 'tailwindcss', 'index.css')
              : path.resolve(stylesheetBase, id)
          return {
            path: resolved,
            base: path.dirname(resolved),
            content: fs.readFileSync(resolved, 'utf8'),
          }
        },
        loadModule: async (id, moduleBase) => {
          const resolved = path.resolve(moduleBase, id)
          const mod = await import(resolved)
          return {
            path: resolved,
            base: path.dirname(resolved),
            module: mod.default ?? mod,
          }
        },
      })

      const srcDir = path.join(__dirname, 'src')
      const files = [path.join(__dirname, 'index.html'), ...collectSourceFiles(srcDir)]
      for (const file of files) {
        result.messages.push({ type: 'dependency', plugin: 'tailwindcss-v4-local', file, parent: fromFile })
      }
      result.messages.push({ type: 'dir-dependency', plugin: 'tailwindcss-v4-local', dir: srcDir, parent: fromFile })

      const compiledCss = compiler.build(extractCandidates(files))
      const parsed = postcss.parse(compiledCss, { from: fromFile })
      root.removeAll()
      root.append(...parsed.nodes)
    },
  }
}
tailwindV4Plugin.postcss = true

export default {
  plugins: [tailwindV4Plugin(), autoprefixer()],
}
