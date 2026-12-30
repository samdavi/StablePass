import type { HashScope, HashType, LookupMode, LookupSite } from "@/lib/api"
import { CircleHelpIcon } from "lucide-react"

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

type LookupSettingsProps = {
  hashTypes: HashType[]
  lookupSites: LookupSite[]
  hashScope: HashScope
  selectedHashTypes: string[]
  selectedLookupSites: string[]
  lookupMode: LookupMode
  disabled?: boolean
  hashTypesInvalid?: boolean
  lookupSitesInvalid?: boolean
  onHashScopeChange: (value: HashScope) => void
  onSelectedHashTypesChange: (value: string[]) => void
  onSelectedLookupSitesChange: (value: string[]) => void
  onLookupModeChange: (value: LookupMode) => void
}

export function LookupSettings({
  hashTypes,
  lookupSites,
  hashScope,
  selectedHashTypes,
  selectedLookupSites,
  lookupMode,
  disabled = false,
  hashTypesInvalid = false,
  lookupSitesInvalid = false,
  onHashScopeChange,
  onSelectedHashTypesChange,
  onSelectedLookupSitesChange,
  onLookupModeChange,
}: LookupSettingsProps) {
  const selectedCount = selectedLookupSites.length
  const siteSummary =
    selectedCount === lookupSites.length
      ? "All lookup sites"
      : selectedCount === 0
        ? "No lookup sites selected"
        : `${selectedCount} of ${lookupSites.length} lookup sites`

  return (
    <div className="grid gap-6">
      <section className="grid gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-medium">How carefully should we search?</h3>
            <HelpTip text="Fast stops at the first confirmed leak. Complete keeps checking every selected source so the report is complete. In both modes, any confirmed match means the password is unsafe." />
          </div>
          <p className="text-sm text-muted-foreground">
            Fast is quicker and stops at the first leak. Complete checks every selected source and shows the full picture.
          </p>
        </div>
        <RadioGroup
          value={lookupMode}
          onValueChange={(value) => onLookupModeChange(value as LookupMode)}
          className="grid gap-3 md:grid-cols-2"
          disabled={disabled}
        >
          <ModeCard
            value="strict"
            title="Fast"
            badge="Recommended"
            description="If the hash is found in one lookup, stop immediately and treat the password as unsafe."
          />
          <ModeCard
            value="complete"
            title="Complete"
            description="Search every selected source, even after a match. Any confirmed match still means the password is unsafe."
          />
        </RadioGroup>
      </section>

      <section className="grid gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className={`font-medium ${hashTypesInvalid ? "field-invalid" : ""}`}>Which hash types should we search?</h3>
            <HelpTip text="Common is enough for most websites. All hash types takes longer. Specific lets you pick only the hashes you care about." />
          </div>
          <p className="text-sm text-muted-foreground">
            Common covers the hashes most websites store. Sites that time out or hit a limit are skipped.
          </p>
        </div>
        <RadioGroup
          value={hashScope}
          onValueChange={(value) => onHashScopeChange(value as HashScope)}
          className="grid gap-2"
          disabled={disabled}
        >
          <ScopeRow value="common" title="Common hash types" description="MD5, SHA-1, SHA-256, SHA-512, NTLM" />
          <ScopeRow value="all" title="All hash types" description="Every hash type this tool can compute" />
          <ScopeRow value="specific" title="Specific hash types" description="Search only the types you select" />
        </RadioGroup>
        {hashScope === "specific" ? (
          <div className={`grid grid-cols-2 gap-2 rounded-xl bg-muted/70 p-3 sm:grid-cols-3 ${hashTypesInvalid ? "ring-2 ring-destructive/50" : ""}`}>
            {hashTypes.map((hashType) => {
              const checked = selectedHashTypes.includes(hashType.id)
              return (
                <label key={hashType.id} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={checked}
                    disabled={disabled}
                    onCheckedChange={(value) => {
                      onSelectedHashTypesChange(
                        value
                          ? [...selectedHashTypes, hashType.id]
                          : selectedHashTypes.filter((item) => item !== hashType.id)
                      )
                    }}
                  />
                  <span>
                    {hashType.label}
                    {hashType.common ? <span className="ml-1 text-xs text-muted-foreground">common</span> : null}
                  </span>
                </label>
              )
            })}
          </div>
        ) : null}
      </section>

      <Accordion type="single" collapsible className="rounded-2xl border bg-card px-4">
        <AccordionItem value="advanced">
          <AccordionTrigger>Advanced options</AccordionTrigger>
          <AccordionContent className="grid gap-3 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <h3 className={`font-medium ${lookupSitesInvalid ? "field-invalid" : ""}`}>Which lookup sites should we search?</h3>
                <HelpTip text="All sites are selected by default. Uncheck a site to skip it. Hash type selection still applies, so a site is queried only when it covers a selected hash." />
              </div>
              <p className="text-sm text-muted-foreground">{siteSummary}. Status, progress, and the report only include the sites you keep selected.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="text-sm text-primary underline-offset-4 hover:underline disabled:opacity-50"
                disabled={disabled}
                onClick={() => onSelectedLookupSitesChange(lookupSites.map((site) => site.id))}
              >
                Select all
              </button>
              <button
                type="button"
                className="text-sm text-muted-foreground underline-offset-4 hover:underline disabled:opacity-50"
                disabled={disabled}
                onClick={() => onSelectedLookupSitesChange([])}
              >
                Clear
              </button>
            </div>
            <div className={`grid gap-2 rounded-xl bg-muted/70 p-3 ${lookupSitesInvalid ? "ring-2 ring-destructive/50" : ""}`}>
              {lookupSites.map((site) => {
                const checked = selectedLookupSites.includes(site.id)
                return (
                  <label key={site.id} className="flex items-start gap-2 text-sm">
                    <Checkbox
                      checked={checked}
                      disabled={disabled}
                      onCheckedChange={(value) => {
                        onSelectedLookupSitesChange(
                          value
                            ? [...selectedLookupSites, site.id]
                            : selectedLookupSites.filter((item) => item !== site.id)
                        )
                      }}
                    />
                    <span>
                      <span className="block font-medium">{site.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {site.hashTypes.map((hashId) => hashTypes.find((item) => item.id === hashId)?.label || hashId).join(", ")}
                      </span>
                    </span>
                  </label>
                )
              })}
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  )
}

function ModeCard({
  value,
  title,
  description,
  badge,
}: {
  value: string
  title: string
  description: string
  badge?: string
}) {
  return (
    <Label className="flex cursor-pointer items-start gap-3 rounded-2xl border bg-card p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md has-data-[state=checked]:border-primary has-data-[state=checked]:ring-2 has-data-[state=checked]:ring-primary/20">
      <RadioGroupItem value={value} className="mt-1" />
      <span className="grid gap-1">
        <span className="flex items-center gap-2 font-medium">
          {title}
          {badge ? <Badge variant="secondary">{badge}</Badge> : null}
        </span>
        <span className="text-sm font-normal text-muted-foreground">{description}</span>
      </span>
    </Label>
  )
}

function ScopeRow({
  value,
  title,
  description,
}: {
  value: string
  title: string
  description: string
}) {
  return (
    <Label className="flex cursor-pointer items-start gap-3 rounded-xl border bg-card px-3 py-3">
      <RadioGroupItem value={value} className="mt-1" />
      <span>
        <span className="block font-medium">{title}</span>
        <span className="block text-sm font-normal text-muted-foreground">{description}</span>
      </span>
    </Label>
  )
}

export function HelpTip({ text }: { text: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" className="text-muted-foreground hover:text-foreground" aria-label="More information">
          <CircleHelpIcon className="size-4" />
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">{text}</TooltipContent>
    </Tooltip>
  )
}
