import {
  Building2Icon,
  CreditCardIcon,
  GlobeIcon,
  HeartPulseIcon,
  LandmarkIcon,
  ShieldIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"

type LogoAsset = {
  src: string
  alt: string
}

const OFFICIAL_SQUARE_ICONS: Record<string, LogoAsset[]> = {
  nist: [{ src: "/logos/compliance/nist.png", alt: "NIST official icon" }],
  owasp: [{ src: "/logos/compliance/owasp.svg", alt: "OWASP official icon" }],
  cisa: [{ src: "/logos/compliance/cisa.svg", alt: "CISA official seal" }],
  ncsc: [{ src: "/logos/compliance/ncsc.png", alt: "UK NCSC official icon" }],
  pcidss: [{ src: "/logos/compliance/pcidss.png", alt: "PCI SSC official icon" }],
  iso27001: [{ src: "/logos/compliance/iso27001.svg", alt: "ISO official icon" }],
  soc2: [{ src: "/logos/compliance/soc2.png", alt: "AICPA official icon" }],
  hipaa: [{ src: "/logos/compliance/hipaa.svg", alt: "US HHS official seal" }],
  cyberessentials: [{ src: "/logos/compliance/cyberessentials.png", alt: "UK Cyber Essentials official icon" }],
  cis: [{ src: "/logos/compliance/cis.png", alt: "CIS official icon" }],
  gdpr_nis2: [{ src: "/logos/compliance/gdpr_nis2.svg", alt: "European Union official emblem" }],
  bsi_anssi: [
    { src: "/logos/compliance/bsi.png", alt: "BSI Germany official icon" },
    { src: "/logos/compliance/anssi.png", alt: "ANSSI France official icon" },
  ],
}

/** Uniform 1:1 square official icons for each of the 12 compliance bodies (light & dark mode safe). */
export function ComplianceBodyLogo({
  id,
  size = "md",
  className,
}: {
  id: string
  size?: "xs" | "sm" | "md"
  className?: string
}) {
  const assets = OFFICIAL_SQUARE_ICONS[id]
  if (!assets || assets.length === 0) {
    return (
      <div
        className={cn(
          "grid shrink-0 place-items-center border border-border/70 bg-white text-primary shadow-2xs",
          size === "xs"
            ? "size-4 rounded-[4px]"
            : size === "sm"
              ? "size-7 rounded-md"
              : "size-10 rounded-lg",
          className
        )}
      >
        <ShieldIcon className={size === "xs" ? "size-2.5" : "size-4"} />
      </div>
    )
  }

  // In compact TOC ("xs"), keep a single crisp square icon so every row aligns identically.
  const shown = size === "xs" ? [assets[0]] : assets

  if (shown.length === 1) {
    const asset = shown[0]
    return (
      <span
        className={cn(
          "inline-flex shrink-0 items-center justify-center overflow-hidden border border-border/70 bg-white shadow-2xs",
          size === "xs"
            ? "size-4 rounded-[4px] p-[1px]"
            : size === "sm"
              ? "size-7 rounded-md p-1"
              : "size-10 rounded-lg p-1",
          className
        )}
      >
        <img
          src={asset.src}
          alt={asset.alt}
          loading="lazy"
          className="size-full object-contain"
        />
      </span>
    )
  }

  // Dual square icons (e.g. BSI + ANSSI) at card sizes
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1.5", className)}>
      {shown.map((asset) => (
        <span
          key={asset.src}
          className={cn(
            "inline-flex shrink-0 items-center justify-center overflow-hidden border border-border/70 bg-white shadow-2xs",
            size === "sm" ? "size-7 rounded-md p-1" : "size-10 rounded-lg p-1"
          )}
        >
          <img
            src={asset.src}
            alt={asset.alt}
            loading="lazy"
            className="size-full object-contain"
          />
        </span>
      ))}
    </span>
  )
}

function UsFlagIcon() {
  return (
    <svg viewBox="0 0 18 12" className="h-3 w-4 shrink-0 rounded-[2px] shadow-2xs" aria-hidden="true">
      <rect width="18" height="12" fill="#ffffff" />
      <rect y="0" width="18" height="1.7" fill="#b91c1c" />
      <rect y="3.4" width="18" height="1.7" fill="#b91c1c" />
      <rect y="6.8" width="18" height="1.7" fill="#b91c1c" />
      <rect y="10.2" width="18" height="1.8" fill="#b91c1c" />
      <rect width="8" height="6.8" fill="#1e3a8a" />
      <circle cx="2" cy="2" r="0.65" fill="#fff" />
      <circle cx="4.2" cy="2" r="0.65" fill="#fff" />
      <circle cx="6.2" cy="2" r="0.65" fill="#fff" />
      <circle cx="3.1" cy="3.5" r="0.65" fill="#fff" />
      <circle cx="5.2" cy="3.5" r="0.65" fill="#fff" />
      <circle cx="2" cy="5" r="0.65" fill="#fff" />
      <circle cx="4.2" cy="5" r="0.65" fill="#fff" />
      <circle cx="6.2" cy="5" r="0.65" fill="#fff" />
    </svg>
  )
}

function UkFlagIcon() {
  return (
    <svg viewBox="0 0 18 12" className="h-3 w-4 shrink-0 rounded-[2px] shadow-2xs" aria-hidden="true">
      <rect width="18" height="12" fill="#012169" />
      <path d="M0 0l18 12M18 0L0 12" stroke="#ffffff" strokeWidth="2.3" />
      <path d="M0 0l18 12M18 0L0 12" stroke="#c8102e" strokeWidth="1" />
      <path d="M9 0v12M0 6h18" stroke="#ffffff" strokeWidth="3.4" />
      <path d="M9 0v12M0 6h18" stroke="#c8102e" strokeWidth="2" />
    </svg>
  )
}

function EuFlagIcon() {
  return (
    <svg viewBox="0 0 18 12" className="h-3 w-4 shrink-0 rounded-[2px] shadow-2xs" aria-hidden="true">
      <rect width="18" height="12" fill="#003399" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
        const rad = (deg * Math.PI) / 180
        return (
          <circle
            key={deg}
            cx={9 + Math.cos(rad) * 3.8}
            cy={6 + Math.sin(rad) * 3.8}
            r="0.7"
            fill="#ffcc00"
          />
        )
      })}
    </svg>
  )
}

function DeFrFlagsIcon() {
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5" aria-hidden="true">
      <svg viewBox="0 0 15 10" className="h-2.5 w-3.5 rounded-[1.5px] shadow-2xs">
        <rect width="15" height="3.33" fill="#111827" />
        <rect y="3.33" width="15" height="3.34" fill="#dc2626" />
        <rect y="6.67" width="15" height="3.33" fill="#facc15" />
      </svg>
      <svg viewBox="0 0 15 10" className="h-2.5 w-3.5 rounded-[1.5px] shadow-2xs">
        <rect width="5" height="10" fill="#1d4ed8" />
        <rect x="5" width="5" height="10" fill="#ffffff" />
        <rect x="10" width="5" height="10" fill="#dc2626" />
      </svg>
    </span>
  )
}

/** Crisp flag or sector icon shown inside each standard's Region/Scope pill and far-right of TOC. */
export function ComplianceRegionIcon({ id }: { id: string }) {
  switch (id) {
    case "nist":
    case "cisa":
      return <UsFlagIcon />
    case "owasp":
      return <GlobeIcon className="size-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
    case "ncsc":
    case "cyberessentials":
      return <UkFlagIcon />
    case "pcidss":
      return <CreditCardIcon className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
    case "iso27001":
      return <GlobeIcon className="size-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
    case "soc2":
      return <Building2Icon className="size-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
    case "hipaa":
      return <HeartPulseIcon className="size-3.5 shrink-0 text-cyan-600 dark:text-cyan-400" />
    case "cis":
      return <LandmarkIcon className="size-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
    case "gdpr_nis2":
      return <EuFlagIcon />
    case "bsi_anssi":
      return <DeFrFlagsIcon />
    default:
      return <GlobeIcon className="size-3.5 shrink-0 text-primary" />
  }
}
