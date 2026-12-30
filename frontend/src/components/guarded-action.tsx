import type { ReactNode } from "react"

type GuardedActionProps = {
  blocked: boolean
  onBlocked: () => void
  children: ReactNode
}

export function GuardedAction({ blocked, onBlocked, children }: GuardedActionProps) {
  return (
    <div
      className={blocked ? "cursor-not-allowed" : undefined}
      onClick={() => {
        if (blocked) {
          onBlocked()
        }
      }}
    >
      {children}
    </div>
  )
}
