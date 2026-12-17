import { packager } from '@electron/packager'
import { executable } from '../desktop/codex.js'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

const paths = await packager({
  dir: '.',
  name: 'Docpath',
  out: 'release',
  overwrite: true,
  asar: true,
  appBundleId: 'pl.docpath.reader',
  appCategoryType: 'public.app-category.education',
  icon: process.platform === 'darwin' ? 'build/icon.icns' : undefined,
  ignore: [
    /^\/(?!dist(?:\/|$)|desktop(?:\/|$)|node_modules(?:\/|$)|package\.json$).+/,
    /^\/node_modules\/@openai(?:\/|$)/,
  ],
  extraResource: executable(process.cwd()),
})
for (const path of paths) {
  if (process.platform === 'darwin')
    execFileSync('codesign', ['--force', '--deep', '--sign', '-', join(path, 'Docpath.app')])
  console.log(path)
}
