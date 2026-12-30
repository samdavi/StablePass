export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char] || char))
}

export function downloadTextFile(filename: string, contents: string) {
  const blob = new Blob([contents], { type: "text/plain;charset=utf-8" })
  const link = document.createElement("a")
  link.href = URL.createObjectURL(blob)
  link.download = filename
  link.click()
  URL.revokeObjectURL(link.href)
}

export function printHtml(html: string) {
  const popup = window.open("")
  popup?.document.write(html)
  popup?.document.close()
  popup?.print()
  popup?.close()
}

export function labeledFilename(label: string, suffix: string) {
  const site = label.trim() || "Undefined"
  return `${site}_${suffix}.txt`
}
