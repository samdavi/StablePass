import type { AnalyzeResult, MatchResult } from "@/lib/api"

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
  const popup = window.open("", "_blank")
  if (!popup) {
    return
  }
  popup.document.open()
  popup.document.write(html)
  popup.document.close()
  popup.focus()
  setTimeout(() => {
    popup.print()
  }, 250)
}

export function labeledFilename(label: string, suffix: string) {
  const site = (label.trim() || "StablePass").replace(/[^a-zA-Z0-9._-]+/g, "_")
  return `${site}_${suffix}.txt`
}

const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="38" height="38" aria-hidden="true">
  <circle cx="32" cy="32" r="32" fill="#005865" />
  <path d="M22 28v-5a10 10 0 0 1 20 0v5" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/>
  <rect x="17" y="27" width="30" height="22" rx="6" fill="#ffffff"/>
  <circle cx="32" cy="35" r="3.2" fill="#005865"/>
  <rect x="30.2" y="37" width="3.6" height="7" rx="1.6" fill="#005865"/>
</svg>`

function isGuessSafe(value?: string) {
  if (!value) return false
  const lower = value.toLowerCase()
  return lower.includes("centuries") || lower.includes("years")
}

function pill(passed: boolean, passText = "PASS", failText = "FAIL") {
  return passed
    ? `<span class="pill pill-pass">${escapeHtml(passText)}</span>`
    : `<span class="pill pill-fail">${escapeHtml(failText)}</span>`
}

export type BrandedReportInput = {
  reportKind: "Generated Password" | "Password Leak Check" | "Password Analysis"
  label: string
  password: string
  strength?: string
  leakStatus?: "safe" | "cracked" | "not_checked"
  leakMatches?: MatchResult[]
  analysis?: AnalyzeResult | null
  salt?: string
  pepper?: string
  includeFullReport: boolean
}

export function buildStyledReportHtml(input: BrandedReportInput): string {
  const {
    reportKind,
    label,
    password,
    strength,
    leakStatus = "not_checked",
    leakMatches = [],
    analysis,
    salt,
    pepper,
    includeFullReport,
  } = input

  const siteLabel = label.trim() || "Unspecified service"
  const timestamp = new Date().toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  })
  const finalStrength = analysis?.passwordstrength || strength || "Unrated"
  const isStrong = analysis?.strong ?? finalStrength === "Strong Password"

  const leakBanner =
    leakStatus === "safe"
      ? `<div class="banner banner-pass">
           <div class="banner-title">Not found in rainbow tables or public leak sources</div>
           <div class="banner-desc">The selected public lookup sources did not find or reverse this password.</div>
         </div>`
      : leakStatus === "cracked"
        ? `<div class="banner banner-fail">
             <div class="banner-title">Unsafe — Found in public leak or rainbow-table sources</div>
             <div class="banner-desc">${
               leakMatches.length
                 ? `Matched on: ${escapeHtml(leakMatches.map((m) => `${m.site}${m.hash_type ? ` (${m.hash_type})` : ""}`).join(", "))}. Replace this password immediately.`
                 : "This password hash was reversed online. Replace it immediately."
             }</div>
           </div>`
        : `<div class="banner banner-neutral">
             <div class="banner-title">Local analysis only</div>
             <div class="banner-desc">Use the StablePass Check page to test this password against live public leak and rainbow-table sources.</div>
           </div>`

  const complianceBanner = `<div class="banner ${isStrong ? "banner-pass" : "banner-fail"}">
    <div class="banner-title">${escapeHtml(finalStrength)} — ${isStrong ? "Complies with best practices" : "Does not comply with best practices"}</div>
    <div class="banner-desc">${
      isStrong
        ? "Meets published NIST, OWASP, CISA, and NCSC length and randomness guidance."
        : "Falls short of published guidance or contains predictable patterns."
    }</div>
  </div>`

  const counts = analysis?.counts
  const crack = analysis?.crackTimes
  const metricsHtml = analysis
    ? `<section class="section">
        <h2>Summary Metrics</h2>
        <div class="grid-4">
          <div class="metric"><div class="metric-label">Length</div><div class="metric-val">${counts?.length ?? password.length} chars</div></div>
          <div class="metric"><div class="metric-label">Effective Entropy</div><div class="metric-val">${analysis.entropyBits ?? "-"} bits</div></div>
          <div class="metric"><div class="metric-label">Unique Chars</div><div class="metric-val">${counts?.unique ?? "-"}</div></div>
          <div class="metric"><div class="metric-label">Offline Fast Hash</div><div class="metric-val">${escapeHtml(crack?.offlineFastHash || "-")}</div></div>
        </div>
      </section>`
    : ""

  let detailedHtml = ""
  if (includeFullReport && analysis) {
    // 1. Pattern & weakness checks
    const groups = analysis.checkGroups || []
    const allChecks = groups.flatMap((g) => g.checks)
    const failedChecks = allChecks.filter((c) => !c.passed)
    const patternHtml = groups.length
      ? `<section class="section">
          <h2>Pattern &amp; Weakness Checks (${allChecks.length - failedChecks.length}/${allChecks.length} Passed)</h2>
          <div class="grid-2">
            ${groups
              .map((g) => {
                const fails = g.checks.filter((c) => !c.passed)
                return `<div class="box ${fails.length ? "box-fail" : "box-pass"}">
                  <div class="box-head">
                    <span class="box-title">${escapeHtml(g.title)}</span>
                    ${fails.length === 0 ? pill(true) : pill(false, "PASS", `${fails.length} FAIL`)}
                  </div>
                  ${
                    fails.length
                      ? `<ul class="mini-list">${fails
                          .map((f) => `<li><strong>${escapeHtml(f.label)}:</strong> ${escapeHtml(f.detail)}</li>`)
                          .join("")}</ul>`
                      : `<p class="muted">All ${g.checks.length} checks passed.</p>`
                  }
                </div>`
              })
              .join("")}
          </div>
        </section>`
      : ""

    // 2. Compliance
    const compliance = analysis.compliance || []
    const compPassed = compliance.filter((c) => c.passed).length
    const complianceHtml = compliance.length
      ? `<section class="section">
          <h2>Published Guidance Compliance (${compPassed}/${compliance.length} Passed)</h2>
          <table>
            <thead><tr><th>Status</th><th>Standard</th><th>Requirement</th><th>Detail</th></tr></thead>
            <tbody>
              ${compliance
                .map(
                  (item) => `<tr>
                    <td>${pill(item.passed)}</td>
                    <td><strong>${escapeHtml(item.source)}</strong></td>
                    <td>${escapeHtml(item.rule)}</td>
                    <td class="muted">${escapeHtml(item.detail)}</td>
                  </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </section>`
      : ""

    // 3. Guessing time
    const guessingHtml = crack
      ? `<section class="section">
          <h2>Estimated Guessing Time</h2>
          <div class="grid-2">
            ${[
              ["Online, throttled (100/hr)", crack.onlineThrottled],
              ["Online, unthrottled (10/s)", crack.onlineUnthrottled],
              ["Offline fast hash (10B/s)", crack.offlineFastHash],
              ["Offline slow hash (10k/s)", crack.offlineSlowHash],
            ]
              .map(
                ([name, val]) => `<div class="box ${isGuessSafe(val) ? "box-pass" : "box-fail"}">
                  <div class="box-head">
                    <span class="box-title">${escapeHtml(name || "")}</span>
                    ${pill(isGuessSafe(val))}
                  </div>
                  <div class="metric-val-sm">${escapeHtml(val || "-")}</div>
                </div>`
              )
              .join("")}
          </div>
        </section>`
      : ""

    // 4. Recommendations
    const recs = analysis.recommendations || []
    const recsHtml = recs.length
      ? `<section class="section">
          <h2>Recommendations</h2>
          <ul class="rec-list">${recs.map((tip) => `<li>${escapeHtml(tip)}</li>`).join("")}</ul>
        </section>`
      : ""

    // 5. Technical Metadata (Hashes, Storage Hashes, Encodings, Character Counts)
    const fastHashes = analysis.hashes || []
    const storage = analysis.storageHashes
    const saltPepper = analysis.saltPepperHashes || []
    const metadataHtml = `<section class="section page-break">
        <h2>Technical Metadata</h2>
        ${
          counts
            ? `<div class="grid-4" style="margin-bottom:12px;">
                <div class="metric"><div class="metric-label">Lowercase / Uppercase</div><div class="metric-val-sm">${counts.lowercase} / ${counts.uppercase}</div></div>
                <div class="metric"><div class="metric-label">Numbers / Symbols</div><div class="metric-val-sm">${counts.numbers} / ${counts.symbols}</div></div>
                <div class="metric"><div class="metric-label">Spaces / Unicode</div><div class="metric-val-sm">${counts.spaces} / ${counts.unicode}</div></div>
                <div class="metric"><div class="metric-label">Charset / UTF-8 Bytes</div><div class="metric-val-sm">${analysis.charsetSize ?? "-"} / ${counts.bytesUtf8}</div></div>
              </div>`
            : ""
        }
        ${
          fastHashes.length
            ? `<h3>Fast Cryptographic Hashes</h3>
               <table class="mono-table">
                 <thead><tr><th>Algorithm</th><th>Digest</th></tr></thead>
                 <tbody>${fastHashes
                   .map((h) => `<tr><td><strong>${escapeHtml(h.label)}</strong></td><td class="mono">${escapeHtml(h.value)}</td></tr>`)
                   .join("")}</tbody>
               </table>`
            : ""
        }
        ${
          storage
            ? `<h3>Recommended Password Storage Hashes ${salt || pepper ? "(Custom Salt/Pepper)" : "(Demo Salt)"}</h3>
               <table class="mono-table">
                 <thead><tr><th>Algorithm</th><th>Output</th></tr></thead>
                 <tbody>
                   ${storage.argon2id?.hash ? `<tr><td><strong>Argon2id</strong></td><td class="mono">${escapeHtml(storage.argon2id.hash)}</td></tr>` : ""}
                   ${storage.bcrypt?.hash ? `<tr><td><strong>bcrypt (cost ${storage.bcrypt.cost ?? 10})</strong></td><td class="mono">${escapeHtml(storage.bcrypt.hash)}</td></tr>` : ""}
                   ${storage.scrypt?.hash ? `<tr><td><strong>scrypt (n=${storage.scrypt.n})</strong></td><td class="mono">${escapeHtml(storage.scrypt.hash)}</td></tr>` : ""}
                   ${storage.pbkdf2?.hash ? `<tr><td><strong>PBKDF2-SHA256 (${storage.pbkdf2.iterations})</strong></td><td class="mono">${escapeHtml(storage.pbkdf2.hash)}</td></tr>` : ""}
                 </tbody>
               </table>`
            : ""
        }
        ${
          saltPepper.length
            ? `<h3>Salt &amp; Pepper Variants</h3>
               <table class="mono-table">
                 <thead><tr><th>Variant</th><th>SHA-256</th></tr></thead>
                 <tbody>${saltPepper
                   .map((v) => `<tr><td><strong>${escapeHtml(v.label)}</strong></td><td class="mono">${escapeHtml(v.sha256)}</td></tr>`)
                   .join("")}</tbody>
               </table>`
            : ""
        }
        ${
          analysis.encodings
            ? `<h3>Encodings</h3>
               <table class="mono-table">
                 <tbody>
                   <tr><td><strong>UTF-8 Hex</strong></td><td class="mono">${escapeHtml(analysis.encodings.utf8Hex || "-")}</td></tr>
                   <tr><td><strong>Base64</strong></td><td class="mono">${escapeHtml(analysis.encodings.base64 || "-")}</td></tr>
                 </tbody>
               </table>`
            : ""
        }
      </section>`

    detailedHtml = patternHtml + complianceHtml + guessingHtml + recsHtml + metadataHtml
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>StablePass Report — ${escapeHtml(siteLabel)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      color: #0f172a;
      background: #ffffff;
      font-size: 12px;
      line-height: 1.45;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .page { max-width: 820px; margin: 0 auto; padding: 20px; }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      border-bottom: 2px solid #005865;
      padding-bottom: 14px;
      margin-bottom: 18px;
    }
    .brand { display: flex; align-items: center; gap: 12px; }
    .brand-name { font-size: 20px; font-weight: 700; color: #005865; letter-spacing: -0.02em; }
    .brand-sub { font-size: 12px; color: #475569; }
    .meta-right { text-align: right; font-size: 11px; color: #475569; }
    .meta-right strong { color: #0f172a; font-size: 12px; display: block; }
    .password-card {
      background: #f3f8f8;
      border: 1px solid #cbd5e1;
      border-radius: 12px;
      padding: 16px;
      margin-bottom: 16px;
    }
    .label-row { font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #475569; margin-bottom: 6px; }
    .password-box {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 17px;
      font-weight: 600;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 10px 14px;
      word-break: break-all;
      color: #0f172a;
      margin-bottom: 12px;
    }
    .banner {
      border-radius: 8px;
      padding: 9px 12px;
      margin-top: 8px;
      border: 1px solid transparent;
    }
    .banner-pass { background: #ecfdf5; border-color: #a7f3d0; color: #065f46; }
    .banner-fail { background: #fef2f2; border-color: #fecaca; color: #991b1b; }
    .banner-neutral { background: #f8fafc; border-color: #e2e8f0; color: #334155; }
    .banner-title { font-weight: 600; font-size: 12.5px; }
    .banner-desc { font-size: 11.5px; opacity: 0.9; margin-top: 2px; }
    .section { margin-top: 18px; break-inside: avoid-page; }
    .page-break { page-break-before: always; }
    h2 {
      font-size: 14px;
      font-weight: 700;
      color: #005865;
      margin: 0 0 10px 0;
      padding-bottom: 4px;
      border-bottom: 1px solid #e2e8f0;
    }
    h3 { font-size: 12px; font-weight: 600; color: #334155; margin: 12px 0 6px 0; }
    .grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
    .grid-2 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
    .metric {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 10px;
    }
    .metric-label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.04em; color: #64748b; }
    .metric-val { font-size: 15px; font-weight: 700; color: #0f172a; margin-top: 2px; }
    .metric-val-sm { font-size: 13px; font-weight: 600; color: #0f172a; margin-top: 2px; }
    .box {
      border-radius: 8px;
      padding: 10px;
      border: 1px solid #e2e8f0;
      background: #ffffff;
      break-inside: avoid;
    }
    .box-pass { border-color: #a7f3d0; background: #f0fdf4; }
    .box-fail { border-color: #fecaca; background: #fef2f2; }
    .box-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 4px; }
    .box-title { font-weight: 600; font-size: 12px; }
    .pill {
      display: inline-block;
      font-size: 10px;
      font-weight: 700;
      padding: 2px 7px;
      border-radius: 999px;
      letter-spacing: 0.03em;
      white-space: nowrap;
    }
    .pill-pass { background: #d1fae5; color: #065f46; border: 1px solid #6ee7b7; }
    .pill-fail { background: #fee2e2; color: #991b1b; border: 1px solid #fca5a5; }
    .muted { color: #64748b; font-size: 11px; margin: 0; }
    .mini-list { margin: 4px 0 0 16px; padding: 0; font-size: 11px; color: #7f1d1d; }
    .mini-list li { margin-bottom: 2px; }
    .rec-list { margin: 0 0 0 18px; padding: 0; }
    .rec-list li { margin-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    th { background: #f3f8f8; color: #005865; font-weight: 600; font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.03em; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; word-break: break-all; font-size: 10px; }
    .footer {
      margin-top: 24px;
      padding-top: 10px;
      border-top: 1px solid #e2e8f0;
      font-size: 10.5px;
      color: #64748b;
      display: flex;
      justify-content: space-between;
    }
    .no-print {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-bottom: 12px;
    }
    .print-btn {
      background: #005865;
      color: #ffffff;
      border: none;
      border-radius: 8px;
      padding: 8px 14px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    @media print {
      .no-print { display: none; }
      .page { padding: 0; max-width: none; }
    }
  </style>
</head>
<body>
  <div class="page">
    <div class="no-print">
      <button class="print-btn" onclick="window.print()">Print / Save as PDF</button>
    </div>
    <header class="header">
      <div class="brand">
        ${LOGO_SVG}
        <div>
          <div class="brand-name">StablePass</div>
          <div class="brand-sub">${escapeHtml(reportKind)} Report</div>
        </div>
      </div>
      <div class="meta-right">
        <strong>${escapeHtml(siteLabel)}</strong>
        <div>Generated ${escapeHtml(timestamp)}</div>
      </div>
    </header>

    <section class="password-card">
      <div class="label-row">Password for ${escapeHtml(siteLabel)}</div>
      <div class="password-box">${escapeHtml(password)}</div>
      ${leakBanner}
      ${complianceBanner}
    </section>

    ${metricsHtml}
    ${detailedHtml}

    <footer class="footer">
      <span>StablePass · https://stablepass.com</span>
      <span>Generated locally on your device — never stored on the server.</span>
    </footer>
  </div>
</body>
</html>`
}
