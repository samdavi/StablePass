import { FileTextIcon, PrinterIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export type ExportFormat = "pdf" | "txt"

type SavePrintDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: "txt" | "print"
  format?: ExportFormat
  onFormatChange?: (format: ExportFormat) => void
  label: string
  onLabelChange: (value: string) => void
  includeReport: boolean
  onIncludeReportChange: (value: boolean) => void
  onContinue: () => void
  idPrefix: string
  titleNoun?: string
}

export function SavePrintDialog({
  open,
  onOpenChange,
  mode,
  format = "pdf",
  onFormatChange,
  label,
  onLabelChange,
  includeReport,
  onIncludeReportChange,
  onContinue,
  idPrefix,
  titleNoun = "password",
}: SavePrintDialogProps) {
  const labelId = `${idPrefix}-save-label`

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{mode === "txt" ? `Save ${titleNoun} report` : `Print ${titleNoun} report`}</DialogTitle>
          <DialogDescription>
            Add an optional label. Everything is formatted locally in your browser — nothing is sent to the server.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          autoComplete="off"
          onSubmit={(event) => {
            event.preventDefault()
            onContinue()
          }}
        >
          <div className="grid gap-2">
            <Label htmlFor={labelId}>Website or service (optional)</Label>
            <Input
              id={labelId}
              name={`${idPrefix}-site-label`}
              value={label}
              onChange={(event) => onLabelChange(event.target.value)}
              placeholder="Amazon"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              data-lpignore="true"
              data-1p-ignore="true"
              data-form-type="other"
            />
          </div>

          {mode === "txt" && onFormatChange ? (
            <div className="grid gap-2">
              <Label>Export format</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onFormatChange("pdf")}
                  className={`flex items-center gap-2 rounded-xl border p-3 text-left text-sm transition-colors ${
                    format === "pdf"
                      ? "border-primary bg-primary/10 ring-1 ring-primary"
                      : "bg-card hover:bg-muted/50"
                  }`}
                >
                  <PrinterIcon className="size-4 shrink-0 text-primary" />
                  <span>
                    <span className="block font-medium">Styled PDF</span>
                    <span className="block text-xs text-muted-foreground">Branded report</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onFormatChange("txt")}
                  className={`flex items-center gap-2 rounded-xl border p-3 text-left text-sm transition-colors ${
                    format === "txt"
                      ? "border-primary bg-primary/10 ring-1 ring-primary"
                      : "bg-card hover:bg-muted/50"
                  }`}
                >
                  <FileTextIcon className="size-4 shrink-0 text-primary" />
                  <span>
                    <span className="block font-medium">Plain Text</span>
                    <span className="block text-xs text-muted-foreground">.txt file</span>
                  </span>
                </button>
              </div>
            </div>
          ) : null}

          <label className="flex cursor-pointer items-start gap-2 text-sm">
            <Checkbox
              checked={includeReport}
              onCheckedChange={(value) => onIncludeReportChange(Boolean(value))}
              className="mt-0.5"
            />
            <span>Include full security report (patterns, compliance, guessing time &amp; hashes)</span>
          </label>
          <DialogFooter>
            <Button type="submit">
              {mode === "print" || format === "pdf" ? "Open PDF / Print" : "Download .txt"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
