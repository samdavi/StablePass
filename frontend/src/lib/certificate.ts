/** Direct client-side Landscape A4 PDF Certificate generator for StablePass (powered by jsPDF). */

export type CertificateData = {
  recipientName: string
  dateLabel: string
}

const SKILLS = [
  "Password Hashing",
  "SQL Injection Awareness",
  "Rainbow Table Defence",
  "Credential Stuffing Prevention",
  "Pattern & Compliance Checks",
  "Strong Password Creation",
]

function safeFileSegment(value: string) {
  const cleaned = value
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return cleaned || "Graduate"
}

export async function downloadCertificatePdf(data: CertificateData): Promise<void> {
  const { jsPDF } = await import("jspdf")

  const name = data.recipientName.trim() || "StablePass Graduate"
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  })

  const pageW = 297
  const pageH = 210

  // Soft white card background
  doc.setFillColor(255, 255, 255)
  doc.rect(0, 0, pageW, pageH, "F")

  // Subtle top-left teal & bottom-right warm accent washes
  doc.setFillColor(240, 253, 250) // #f0fdfa
  doc.roundedRect(14, 14, 115, 42, 6, 6, "F")
  doc.setFillColor(255, 251, 235) // #fffbeb
  doc.roundedRect(pageW - 110, pageH - 52, 96, 38, 6, 6, "F")

  // Outer teal border
  doc.setDrawColor(15, 118, 110) // #0f766e
  doc.setLineWidth(1.6)
  doc.roundedRect(10, 10, pageW - 20, pageH - 20, 4, 4, "S")

  // Inner gold border
  doc.setDrawColor(217, 119, 6) // #d97706
  doc.setLineWidth(0.55)
  doc.roundedRect(14.5, 14.5, pageW - 29, pageH - 29, 2.5, 2.5, "S")

  // Teal corner bracket accents
  doc.setDrawColor(15, 118, 110)
  doc.setLineWidth(1.1)
  const cLen = 7
  // Top-left
  doc.line(17, 17, 17 + cLen, 17)
  doc.line(17, 17, 17, 17 + cLen)
  // Top-right
  doc.line(pageW - 17, 17, pageW - 17 - cLen, 17)
  doc.line(pageW - 17, 17, pageW - 17, 17 + cLen)
  // Bottom-left
  doc.line(17, pageH - 17, 17 + cLen, pageH - 17)
  doc.line(17, pageH - 17, 17, pageH - 17 - cLen)
  // Bottom-right
  doc.line(pageW - 17, pageH - 17, pageW - 17 - cLen, pageH - 17)
  doc.line(pageW - 17, pageH - 17, pageW - 17, pageH - 17 - cLen)

  // --- HEADER ---
  // Vector StablePass circle padlock emblem (top-left)
  const logoCx = 30
  const logoCy = 31
  doc.setFillColor(15, 118, 110)
  doc.circle(logoCx, logoCy, 7.5, "F")
  // Shackle
  doc.setDrawColor(255, 255, 255)
  doc.setLineWidth(1.2)
  doc.roundedRect(logoCx - 2.3, logoCy - 4.7, 4.6, 5, 2.2, 2.2, "S")
  // Lock body
  doc.setFillColor(255, 255, 255)
  doc.roundedRect(logoCx - 3.8, logoCy - 1.2, 7.6, 5.8, 1.2, 1.2, "F")
  // Keyhole
  doc.setFillColor(15, 118, 110)
  doc.circle(logoCx, logoCy + 1.2, 0.9, "F")
  doc.rect(logoCx - 0.45, logoCy + 1.6, 0.9, 1.8, "F")

  // Brand name + tagline
  doc.setFont("helvetica", "bold")
  doc.setFontSize(17)
  doc.setTextColor(15, 118, 110)
  doc.text("StablePass", 41, 30)

  doc.setFont("helvetica", "normal")
  doc.setFontSize(9.5)
  doc.setTextColor(100, 116, 139)
  doc.text("A tool used to keep your passwords safe.", 41, 35.5)

  // Top-right website pill
  const pillW = 36
  const pillH = 7.5
  const pillX = pageW - 24 - pillW
  const pillY = 26.5
  doc.setFillColor(240, 253, 250)
  doc.setDrawColor(153, 246, 228)
  doc.setLineWidth(0.4)
  doc.roundedRect(pillX, pillY, pillW, pillH, 3.7, 3.7, "FD")
  doc.setFont("helvetica", "bold")
  doc.setFontSize(9)
  doc.setTextColor(15, 118, 110)
  doc.text("stablepass.com", pillX + pillW / 2, pillY + 5, { align: "center" })

  // Header divider
  doc.setDrawColor(226, 232, 240)
  doc.setLineWidth(0.35)
  doc.line(24, 44, pageW - 24, 44)

  // --- CENTER CONTENT ---
  const centerX = pageW / 2

  doc.setFont("helvetica", "bold")
  doc.setFontSize(10.5)
  doc.setTextColor(180, 83, 9) // amber-700
  doc.text("C E R T I F I C A T E   O F   C O M P L E T I O N", centerX, 60, { align: "center" })

  doc.setFont("helvetica", "bold")
  doc.setFontSize(28)
  doc.setTextColor(15, 23, 42)
  doc.text("Password Security Fundamentals", centerX, 74, { align: "center" })

  doc.setFont("helvetica", "normal")
  doc.setFontSize(11.5)
  doc.setTextColor(100, 116, 139)
  doc.text("This certificate is proudly presented to", centerX, 86, { align: "center" })

  // Recipient name in serif
  doc.setFont("times", "bold")
  doc.setFontSize(34)
  doc.setTextColor(15, 118, 110)
  doc.text(name, centerX, 102, { align: "center", maxWidth: 220 })

  // Gold underline beneath recipient name
  const nameWidth = Math.min(200, Math.max(70, doc.getTextWidth(name) + 22))
  doc.setDrawColor(245, 158, 11)
  doc.setLineWidth(0.9)
  doc.line(centerX - nameWidth / 2, 106.5, centerX + nameWidth / 2, 106.5)

  // Summary paragraph
  doc.setFont("helvetica", "normal")
  doc.setFontSize(11)
  doc.setTextColor(51, 65, 85)
  const summaryLines = doc.splitTextToSize(
    "for successfully completing the interactive StablePass Password Security Quiz, demonstrating practical understanding of password hashing, SQL injection hash leaks, rainbow-table defence, credential stuffing prevention, and strong password creation.",
    195
  )
  doc.text(summaryLines, centerX, 117, { align: "center", lineHeightFactor: 1.45 })

  // Skill pills (2 tidy rows of 3)
  doc.setFont("helvetica", "bold")
  doc.setFontSize(8.5)
  const rows = [SKILLS.slice(0, 3), SKILLS.slice(3, 6)]
  rows.forEach((row, rowIdx) => {
    const padX = 5
    const gap = 4
    const widths = row.map((label) => doc.getTextWidth(label) + padX * 2 + 3)
    const totalW = widths.reduce((a, b) => a + b, 0) + gap * (row.length - 1)
    let curX = centerX - totalW / 2
    const y = 139 + rowIdx * 10.5
    row.forEach((label, idx) => {
      const w = widths[idx]
      doc.setFillColor(240, 253, 250)
      doc.setDrawColor(153, 246, 228)
      doc.setLineWidth(0.35)
      doc.roundedRect(curX, y, w, 7.2, 3.6, 3.6, "FD")
      doc.setTextColor(15, 118, 110)
      doc.text(label, curX + w / 2, y + 4.9, { align: "center" })
      curX += w + gap
    })
  })

  // --- FOOTER ---
  doc.setDrawColor(226, 232, 240)
  doc.setLineWidth(0.35)
  doc.line(24, 168, pageW - 24, 168)

  // Bottom-left: Date Completed
  doc.setFont("helvetica", "bold")
  doc.setFontSize(8)
  doc.setTextColor(100, 116, 139)
  doc.text("DATE COMPLETED", 26, 177)

  doc.setFont("helvetica", "bold")
  doc.setFontSize(12)
  doc.setTextColor(15, 23, 42)
  doc.text(data.dateLabel, 26, 184)

  // Bottom-right: Clean gold & teal verification seal (no extra text/labels)
  const sealX = pageW - 35
  const sealY = 180
  doc.setFillColor(254, 243, 199) // amber-100
  doc.setDrawColor(217, 119, 6) // amber-600
  doc.setLineWidth(0.9)
  doc.circle(sealX, sealY, 9.5, "FD")

  doc.setDrawColor(15, 118, 110)
  doc.setLineWidth(0.5)
  doc.circle(sealX, sealY, 7, "S")

  // Crisp checkmark inside seal
  doc.setDrawColor(15, 118, 110)
  doc.setLineWidth(1.3)
  doc.line(sealX - 3.2, sealY + 0.2, sealX - 0.8, sealY + 2.6)
  doc.line(sealX - 0.8, sealY + 2.6, sealX + 3.6, sealY - 2.4)

  doc.save(`StablePass-Certificate-${safeFileSegment(name)}.pdf`)
}
