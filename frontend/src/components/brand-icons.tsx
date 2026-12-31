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

export function DockerLogo({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M13.983 11.078h2.119a.186.186 0 0 0 .186-.185V9.006a.186.186 0 0 0-.186-.186h-2.119a.185.185 0 0 0-.185.185v1.888c0 .102.083.185.185.185m-2.954-5.43h2.118a.186.186 0 0 0 .186-.186V3.574a.186.186 0 0 0-.186-.185h-2.118a.185.185 0 0 0-.185.185v1.888c0 .102.082.185.185.185m0 2.716h2.118a.187.187 0 0 0 .186-.186V6.29a.186.186 0 0 0-.186-.185h-2.118a.185.185 0 0 0-.185.185v1.887c0 .102.082.185.185.186m-2.93 0h2.12a.186.186 0 0 0 .184-.186V6.29a.185.185 0 0 0-.185-.185H8.1a.185.185 0 0 0-.185.185v1.887c0 .102.083.185.185.186m-2.964 0h2.119a.186.186 0 0 0 .185-.186V6.29a.185.185 0 0 0-.185-.185H5.136a.186.186 0 0 0-.186.185v1.887c0 .102.084.185.186.186m5.893 2.715h2.118a.186.186 0 0 0 .186-.185V9.006a.186.186 0 0 0-.186-.186h-2.118a.185.185 0 0 0-.185.185v1.888c0 .102.082.185.185.185m-2.93 0h2.12a.185.185 0 0 0 .184-.185V9.006a.185.185 0 0 0-.184-.186h-2.12a.185.185 0 0 0-.184.185v1.888c0 .102.083.185.185.185m-2.964 0h2.119a.185.185 0 0 0 .185-.185V9.006a.185.185 0 0 0-.184-.186h-2.12a.186.186 0 0 0-.186.186v1.887c0 .102.084.185.186.185m-2.92 0h2.12a.185.185 0 0 0 .184-.185V9.006a.185.185 0 0 0-.184-.186h-2.12a.185.185 0 0 0-.184.185v1.888c0 .102.082.185.185.185M23.763 9.89c-.065-.051-.672-.51-1.954-.51-.338.001-.676.03-1.01.087-.248-1.7-1.653-2.53-1.716-2.566l-.344-.199-.226.327c-.284.438-.49.922-.612 1.43-.23.97-.09 1.882.403 2.661-.595.332-1.55.413-1.744.42H.751a.751.751 0 0 0-.75.748 11.376 11.376 0 0 0 .692 4.062c.545 1.428 1.355 2.48 2.41 3.124 1.18.723 3.1 1.137 5.275 1.137.983.003 1.963-.086 2.93-.266a12.248 12.248 0 0 0 3.823-1.389c.98-.567 1.86-1.288 2.61-2.136 1.252-1.418 1.998-2.997 2.553-4.4h.221c1.372 0 2.215-.549 2.68-1.009.309-.293.55-.65.707-1.046l.098-.288Z" />
    </svg>
  )
}
