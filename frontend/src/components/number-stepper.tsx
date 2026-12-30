import { ChevronDownIcon, ChevronUpIcon } from "lucide-react"

import { cn } from "@/lib/utils"

type NumberStepperProps = {
  id: string
  value: number
  min?: number
  max?: number
  disabled?: boolean
  increaseLabel?: string
  decreaseLabel?: string
  onChange: (value: number) => void
}

export function NumberStepper({
  id,
  value,
  min = 0,
  max = 128,
  disabled = false,
  increaseLabel = "Increase",
  decreaseLabel = "Decrease",
  onChange,
}: NumberStepperProps) {
  function clamp(next: number) {
    if (!Number.isFinite(next)) return min
    return Math.min(max, Math.max(min, next))
  }

  return (
    <div
      className={cn(
        "flex h-10 w-full min-w-0 overflow-hidden rounded-lg border border-input bg-background shadow-xs dark:bg-input/30",
        disabled && "opacity-50"
      )}
    >
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        disabled={disabled}
        value={value}
        onChange={(event) => {
          const digits = event.target.value.replace(/\D/g, "")
          onChange(digits === "" ? min : clamp(Number(digits)))
        }}
        className="min-w-0 flex-1 bg-transparent px-3 text-sm tabular-nums outline-none disabled:cursor-not-allowed"
      />
      <div className="flex w-9 flex-col border-l border-input">
        <button
          type="button"
          aria-label={increaseLabel}
          disabled={disabled || value >= max}
          onClick={() => onChange(clamp(value + 1))}
          className="flex flex-1 items-center justify-center bg-primary/10 text-primary transition-colors hover:bg-primary hover:text-primary-foreground disabled:pointer-events-none disabled:opacity-40"
        >
          <ChevronUpIcon className="size-3.5" />
        </button>
        <button
          type="button"
          aria-label={decreaseLabel}
          disabled={disabled || value <= min}
          onClick={() => onChange(clamp(value - 1))}
          className="flex flex-1 items-center justify-center border-t border-input bg-primary/10 text-primary transition-colors hover:bg-primary hover:text-primary-foreground disabled:pointer-events-none disabled:opacity-40"
        >
          <ChevronDownIcon className="size-3.5" />
        </button>
      </div>
    </div>
  )
}
