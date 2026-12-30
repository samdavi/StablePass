type HowThisWorksProps = {
  steps: string[]
  note?: string
}

export function HowThisWorks({ steps, note }: HowThisWorksProps) {
  return (
    <section className="animate-rise rounded-2xl border bg-card/80 p-4 shadow-sm sm:p-5">
      <h2 className="text-sm font-medium">How this works</h2>
      <ol className="mt-3 grid gap-2">
        {steps.map((step, index) => (
          <li key={step} className="grid grid-cols-[auto_1fr] gap-3">
            <div className="flex flex-col items-center">
              <span className="flex size-8 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground shadow-sm">
                {index + 1}
              </span>
              {index < steps.length - 1 ? <span className="mt-1 w-px flex-1 bg-border" /> : null}
            </div>
            <div className="rounded-xl border bg-muted/40 px-3 py-2.5">
              <p className="text-sm leading-5 text-foreground">{step}</p>
            </div>
          </li>
        ))}
      </ol>
      {note ? (
        <p className="mt-3 rounded-xl bg-muted/50 px-3 py-2 text-xs leading-5 text-muted-foreground sm:text-sm">
          {note}
        </p>
      ) : null}
    </section>
  )
}
