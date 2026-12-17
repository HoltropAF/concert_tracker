// * Splits a text into lines no wider than `max` (measured by `measure`), breaking between
// * words; a single word that is too wide is split by letters so nothing is ever cut off.
export function wrapText(text, max, measure) {
  const lines = []
  let line = ''
  for (const word of String(text || '').trim().split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word
    if (measure(next) <= max) { line = next; continue }
    if (line) lines.push(line)
    line = ''
    for (const letter of word) {
      if (line && measure(line + letter) > max) { lines.push(line); line = '' }
      line += letter
    }
  }
  if (line) lines.push(line)
  return lines
}

// * The largest size (from `sizes`) at which the text takes at most `maxLines` lines without cutting
// * a word in two. The smallest size is used, with as many lines as needed, when none manages that.
export function fitLines(text, max, sizes, maxLines, measureAt) {
  let size = sizes[0], lines = []
  const words = String(text || '').trim().split(/\s+/).filter(Boolean)
  for (size of sizes) {
    lines = wrapText(text, max, s => measureAt(s, size))
    if (lines.length <= maxLines && words.every(word => measureAt(word, size) <= max)) break
  }
  return { size, lines }
}
