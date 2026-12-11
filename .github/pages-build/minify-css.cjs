const { readFileSync, writeFileSync } = require('node:fs')
const CleanCSS = require('clean-css')

for (const filename of process.argv.slice(2)) {
  const result = new CleanCSS({ inline: false }).minify(readFileSync(filename, 'utf8'))
  if (result.errors.length) throw new Error(result.errors.join('\n'))
  writeFileSync(filename, result.styles)
}
