import { useId } from "react"

function svgSafeId(value: string) {
  return value.replace(/:/g, "")
}

function CircleLockMark({
  maskId,
  circleFill,
  emblemFill,
}: {
  maskId: string
  circleFill: string
  emblemFill: string
}) {
  return (
    <>
      <defs>
        <mask id={maskId}>
          <rect x="0" y="0" width="100" height="100" fill="black" />
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            fill="white"
            d="M21 38 H79 A7 7 0 0 1 86 45 V62 A36 36 0 0 1 14 62 V45 A7 7 0 0 1 21 38 Z
           M25 49 V62 A25 25 0 0 0 75 62 V49 Z"
          />
          <circle cx="50" cy="48.5" r="14.5" fill="black" stroke="black" strokeWidth="11" />
          <path
            d="M44.5 59 H55.5 V76 H64.5 V91 H55.5 V92 A5.5 5.5 0 0 1 44.5 92 Z"
            fill="black"
            stroke="black"
            strokeWidth="11"
            strokeLinejoin="round"
          />
          <rect x="54" y="72" width="16" height="24" fill="black" />
        </mask>
      </defs>
      <circle cx="50" cy="50" r="50" fill={circleFill} />
      <g transform="translate(50 50) scale(0.66) translate(-50 -50)">
        <path fill={emblemFill} d="M24 33 V26 A26 26 0 0 1 76 26 V33 H65 V26 A15 15 0 0 0 35 26 V33 Z" />
        <rect x="0" y="0" width="100" height="100" fill={emblemFill} mask={`url(#${maskId})`} />
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          fill={emblemFill}
          d="M50 34 A14.5 14.5 0 1 0 50 63 A14.5 14.5 0 1 0 50 34 Z
         M50 42.5 A6 6 0 1 1 50 54.5 A6 6 0 1 1 50 42.5 Z"
        />
        <path
          fill={emblemFill}
          d="M44.5 60 H55.5 V76 H64.5 V81 H59 V85.5 H64.5 V91 H55.5 V92 A5.5 5.5 0 0 1 44.5 92 Z"
        />
      </g>
    </>
  )
}

export function StablePassLogo({ className }: { className?: string }) {
  const maskId = `stablepass-nav-circle-mask-${svgSafeId(useId())}`
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <CircleLockMark maskId={maskId} circleFill="var(--primary)" emblemFill="var(--primary-foreground)" />
    </svg>
  )
}

export function StablePassMonoLogo({ className }: { className?: string }) {
  const maskId = `stablepass-bare-cc-mask-${svgSafeId(useId())}`
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <mask id={maskId}>
          <rect x="0" y="0" width="100" height="100" fill="black" />
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            fill="white"
            d="M21 38 H79 A7 7 0 0 1 86 45 V62 A36 36 0 0 1 14 62 V45 A7 7 0 0 1 21 38 Z
           M25 49 V62 A25 25 0 0 0 75 62 V49 Z"
          />
          <circle cx="50" cy="48.5" r="14.5" fill="black" stroke="black" strokeWidth="11" />
          <path
            d="M44.5 59 H55.5 V76 H64.5 V91 H55.5 V92 A5.5 5.5 0 0 1 44.5 92 Z"
            fill="black"
            stroke="black"
            strokeWidth="11"
            strokeLinejoin="round"
          />
          <rect x="54" y="72" width="16" height="24" fill="black" />
        </mask>
      </defs>
      <path fill="currentColor" d="M24 33 V26 A26 26 0 0 1 76 26 V33 H65 V26 A15 15 0 0 0 35 26 V33 Z" />
      <rect x="0" y="0" width="100" height="100" fill="currentColor" mask={`url(#${maskId})`} />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        fill="currentColor"
        d="M50 34 A14.5 14.5 0 1 0 50 63 A14.5 14.5 0 1 0 50 34 Z
       M50 42.5 A6 6 0 1 1 50 54.5 A6 6 0 1 1 50 42.5 Z"
      />
      <path
        fill="currentColor"
        d="M44.5 60 H55.5 V76 H64.5 V81 H59 V85.5 H64.5 V91 H55.5 V92 A5.5 5.5 0 0 1 44.5 92 Z"
      />
    </svg>
  )
}

export function RenderLogo({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 37 26"
      className={className}
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M26.827.01c-4.596-.216-8.461 3.107-9.12 7.487-.027.203-.066.4-.099.596-1.025 5.454-5.797 9.584-11.53 9.584a11.67 11.67 0 0 1-5.634-1.442.298.298 0 0 0-.444.262v18.854h17.602V22.097c0-2.439 1.971-4.419 4.4-4.419h4.4c4.982 0 8.99-4.15 8.795-9.197C35.02 3.937 31.35.226 26.827.01Z" />
    </svg>
  )
}

export function GitHubLogo({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.53-1.34-1.3-1.7-1.3-1.7-1.06-.72.08-.71.08-.71 1.17.08 1.79 1.2 1.79 1.2 1.04 1.78 2.73 1.27 3.4.97.11-.75.41-1.27.74-1.56-2.55-.29-5.23-1.28-5.23-5.68 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.04 0 0 .96-.31 3.15 1.18a10.9 10.9 0 0 1 5.74 0c2.19-1.49 3.15-1.18 3.15-1.18.62 1.58.23 2.75.11 3.04.74.8 1.18 1.83 1.18 3.08 0 4.41-2.69 5.38-5.25 5.67.42.36.8 1.08.8 2.18 0 1.57-.01 2.84-.01 3.23 0 .31.21.68.8.56A10.52 10.52 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  )
}
