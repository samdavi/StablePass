import { useEffect, useRef, type ReactNode } from "react"

import { Progress } from "@/components/ui/progress"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"

export type StatusLine = {
  level: string
  message: string
}

type StatusPaneProps = {
  visible: boolean
  title: string
  subtitle: string
  progress: number
  lines: StatusLine[]
  action?: ReactNode
  children?: ReactNode
}

export function StatusPane({ visible, title, subtitle, progress, lines, action, children }: StatusPaneProps) {
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const viewport = endRef.current?.closest("[data-slot=scroll-area-viewport]")
    if (viewport instanceof HTMLElement) {
      viewport.scrollTop = viewport.scrollHeight
    }
  }, [lines])

  if (!visible) {
    return null
  }

  return (
    <section className="animate-rise rounded-2xl border bg-card p-4 shadow-sm">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="font-medium">{title}</h3>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>
        <span className="text-sm tabular-nums text-muted-foreground">{Math.round(progress)}%</span>
      </div>
      {action ? <div className="mb-3">{action}</div> : null}
      <Progress value={progress} className="mb-4" />
      {children ? <div className="mb-4">{children}</div> : null}
      <ScrollArea className="h-64 rounded-xl bg-zinc-950 p-3 text-sm text-zinc-100">
        <div className="grid gap-1 font-mono">
          {lines.map((line, index) => (
            <p
              key={`${index}-${line.message}`}
              className={cn(
                line.level === "pass" && "text-emerald-300",
                line.level === "fail" && "text-rose-300",
                line.level === "skip" && "text-amber-300",
                line.level === "checking" && "text-sky-300"
              )}
            >
              {line.message}
            </p>
          ))}
          <div ref={endRef} />
        </div>
      </ScrollArea>
    </section>
  )
}
