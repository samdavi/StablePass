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

type SavePrintDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: "txt" | "print"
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
          <DialogTitle>{mode === "txt" ? `Save ${titleNoun}` : `Print ${titleNoun}`}</DialogTitle>
          <DialogDescription>Add an optional label. This stays on your device.</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-3"
          autoComplete="off"
          onSubmit={(event) => {
            event.preventDefault()
            onContinue()
          }}
        >
          <Label htmlFor={labelId}>Website or service</Label>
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
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={includeReport} onCheckedChange={(value) => onIncludeReportChange(Boolean(value))} />
            Include a short password report
          </label>
          <DialogFooter>
            <Button type="submit">Continue</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
