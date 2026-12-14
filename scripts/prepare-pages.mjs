import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises'

// Both the standalone download and Pages include the licenses for bundled assets.
const packages = ['react', 'react-dom', 'scheduler', 'three', 'lucide-react', '@fontsource-variable/inter']
const notices = await Promise.all(
  packages.map(async (pkg) => pkg + '\n' + (await readFile('node_modules/' + pkg + '/LICENSE', 'utf8'))),
)
const html = await readFile('dist/index.html', 'utf8')
const licenses = '<script type="text/plain" id="third-party-notices">\n' + notices.join('\n\n') + '\n</script>'
await writeFile('dist/index.html', html.replace('</body>', () => licenses + '\n</body>'))
await mkdir('docs', { recursive: true })
await copyFile('dist/index.html', 'docs/index.html')
