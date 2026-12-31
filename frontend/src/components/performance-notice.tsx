import { useState } from "react"

import { GitHubLogo, RenderLogo } from "@/components/brand-icons"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useBootstrap } from "@/lib/bootstrap"
import { dismissPerformanceNotice, performanceNoticeDismissed } from "@/lib/notice"

export function PerformanceNotice() {
  const { showPerformanceNotice } = useBootstrap()
  const [dismissed, setDismissed] = useState(() => performanceNoticeDismissed())
  const noticeOpen = showPerformanceNotice && !dismissed

  if (!showPerformanceNotice) {
    return null
  }

  function closeNotice() {
    dismissPerformanceNotice()
    setDismissed(true)
  }

  return (
    <Dialog
      open={noticeOpen}
      onOpenChange={(open) => {
        if (!open) closeNotice()
      }}
    >
      <DialogContent
        className="sm:max-w-lg"
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Performance Notice</DialogTitle>
          <DialogDescription className="sr-only">
            This site is hosted on-demand on Render with limited resources. Clone the GitHub repository to run it locally.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 text-sm text-muted-foreground">
          <p>
            This site is <strong className="text-foreground">hosted on-demand</strong> on{" "}
            <a
              href="https://render.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-foreground underline underline-offset-4"
            >
              <RenderLogo className="size-4" />
              Render
            </a>{" "}
            with <strong className="text-foreground">limited resources</strong> to minimise costs for this demo. This
            site may have <strong className="text-foreground">slow performance while accessing on the web</strong>. If
            you would like faster performance please consider cloning the repository and running it locally, visit{" "}
            <a
              href="https://github.com/samdavi/StablePass"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-foreground underline underline-offset-4"
            >
              <GitHubLogo className="size-4" />
              GitHub
            </a>{" "}
            for more information.
          </p>
          <p>
            <em>Thank you for your patience 🙏</em>
          </p>
        </div>
        <DialogFooter>
          <Button onClick={closeNotice}>I Understand</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
