import { CopyIcon, DownloadIcon, PrinterIcon } from "lucide-react"

import { Button } from "@/components/ui/button"

type ResultActionsProps = {
  disabled: boolean
  onCopy: () => void
  onSave: () => void
  onPrint: () => void
}

export function ResultActions({ disabled, onCopy, onSave, onPrint }: ResultActionsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" onClick={onCopy} disabled={disabled}>
        <CopyIcon />
        Copy
      </Button>
      <Button type="button" variant="outline" disabled={disabled} onClick={onSave}>
        <DownloadIcon />
        Save
      </Button>
      <Button type="button" variant="outline" disabled={disabled} onClick={onPrint}>
        <PrinterIcon />
        Print
      </Button>
    </div>
  )
}
