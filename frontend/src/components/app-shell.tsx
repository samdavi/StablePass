import { useEffect, useRef, useState } from "react"
import { NavLink, Outlet, useLocation } from "react-router-dom"
import {
  BookOpenIcon,
  ClipboardCheckIcon,
  Code2Icon,
  Gamepad2Icon,
  HomeIcon,
  InfoIcon,
  MenuIcon,
  MoonIcon,
  NewspaperIcon,
  SearchIcon,
  ShieldCheckIcon,
  SparklesIcon,
  SunIcon,
} from "lucide-react"

import { DockerLogo, GitHubLogo, StablePassLogo } from "@/components/brand-icons"
import { NewsTicker } from "@/components/news-ticker"
import { PerformanceNotice } from "@/components/performance-notice"
import { useTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { Toaster } from "@/components/ui/sonner"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { applyRouteSeo } from "@/lib/seo"
import { cn } from "@/lib/utils"

const links = [
  { to: "/generate", label: "Generate", icon: SparklesIcon },
  { to: "/check", label: "Check", icon: SearchIcon },
  { to: "/analyse", label: "Analyse", icon: ShieldCheckIcon },
  { to: "/compliance", label: "Compliance", icon: ClipboardCheckIcon },
  { to: "/understand", label: "Understand", icon: BookOpenIcon },
  { to: "/quiz", label: "Quiz", icon: Gamepad2Icon },
  { to: "/news", label: "News", icon: NewspaperIcon },
  { to: "/dev", label: "Dev", icon: Code2Icon },
  { to: "/about", label: "About", icon: InfoIcon },
]

const toolFooterLinks = [
  { to: "/generate", label: "Generate Password" },
  { to: "/check", label: "Check Password" },
  { to: "/analyse", label: "Analyse Password" },
  { to: "/dev", label: "Developer API (/dev)" },
  { to: "/quiz", label: "Crack the Vault Quiz" },
]

const learnFooterLinks = [
  { to: "/compliance", label: "Compliance Standards" },
  { to: "/understand", label: "Understand Passwords" },
  { to: "/news", label: "Breach News" },
  { to: "/about", label: "About & Contact" },
]

const DOCKER_HUB_URL = "https://hub.docker.com/r/secbysam/stablepass"
const GITHUB_URL = "https://github.com/samdavi/StablePass"

export function AppShell() {
  const { pathname } = useLocation()
  const { theme, setTheme } = useTheme()
  const [menuOpen, setMenuOpen] = useState(false)
  const headerRef = useRef<HTMLElement | null>(null)
  const isDark =
    theme === "dark" ||
    (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches)

  useEffect(() => {
    applyRouteSeo(pathname)
  }, [pathname])

  useEffect(() => {
    const header = headerRef.current
    if (!header) {
      return
    }
    const updateStickyTop = () => {
      document.documentElement.style.setProperty("--app-sticky-top", `${header.offsetHeight + 12}px`)
    }
    updateStickyTop()
    const observer = new ResizeObserver(updateStickyTop)
    observer.observe(header)
    return () => observer.disconnect()
  }, [])

  return (
    <div className="flex min-h-svh flex-col overflow-x-clip">
      <header ref={headerRef} className="sticky top-0 z-40 border-b border-border bg-background shadow-xs">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <NavLink to="/" className="flex shrink-0 items-center gap-2 font-semibold tracking-tight">
            <StablePassLogo className="size-9 shrink-0" />
            <span className="whitespace-nowrap">StablePass</span>
          </NavLink>
          <nav className="hidden items-center gap-0.5 xl:flex" aria-label="Primary navigation">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === "/generate"}
                className={({ isActive }) =>
                  cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[13px] whitespace-nowrap transition-colors",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )
                }
              >
                <link.icon className="size-3.5 shrink-0" />
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="outline" size="icon" asChild>
                  <a
                    href={DOCKER_HUB_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="StablePass on Docker Hub"
                  >
                    <DockerLogo />
                  </a>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Docker Hub</TooltipContent>
            </Tooltip>
            <Button variant="outline" asChild>
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Contribute on GitHub"
              >
                <GitHubLogo />
                <span className="hidden sm:inline">Contribute</span>
              </a>
            </Button>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setTheme(isDark ? "light" : "dark")}
                  aria-label="Toggle colour theme"
                >
                  {isDark ? <SunIcon /> : <MoonIcon />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>{isDark ? "Turn on the lights" : "Turn off the lights"}</TooltipContent>
            </Tooltip>
            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon" className="xl:hidden" aria-label="Open menu">
                  <MenuIcon />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-[min(20rem,88vw)]">
                <SheetHeader>
                  <SheetTitle>Menu</SheetTitle>
                  <SheetDescription>Open a StablePass page.</SheetDescription>
                </SheetHeader>
                <nav className="grid gap-1 px-4 pb-4">
                  <NavLink
                    to="/"
                    end
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        "inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm",
                        isActive ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                      )
                    }
                  >
                    <HomeIcon className="size-4" />
                    Home
                  </NavLink>
                  {links.map((link) => (
                    <NavLink
                      key={link.to}
                      to={link.to}
                      end={link.to === "/generate"}
                      onClick={() => setMenuOpen(false)}
                      className={({ isActive }) =>
                        cn(
                          "inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm",
                          isActive ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                        )
                      }
                    >
                      <link.icon className="size-4" />
                      {link.label}
                    </NavLink>
                  ))}
                </nav>
              </SheetContent>
            </Sheet>
          </div>
        </div>
        <NewsTicker />
        <div id="app-subheader-slot" className="w-full" />
      </header>
      <main className="mx-auto flex w-full max-w-6xl min-w-0 flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8">
        <Outlet />
      </main>
      <footer className="mt-8 border-t border-border/80 bg-card/65">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-8 px-4 py-8 sm:px-6 sm:py-10 md:grid-cols-[1.5fr_1fr_1fr]">
          {/* Brand + Friendly Thanks */}
          <div className="grid content-start gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <NavLink to="/" className="inline-flex items-center gap-2 font-semibold tracking-tight text-foreground">
                <StablePassLogo className="size-8 shrink-0" />
                <span className="text-base font-bold">StablePass</span>
              </NavLink>
              <span className="rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
                Free &amp; Open Source
              </span>
            </div>
            <p className="text-sm font-medium text-foreground">
              🎉 Thanks for trying StablePass!
            </p>
            <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
              A tool used to keep your passwords safe — checked against public breach and rainbow-table sources, never
              stored.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button variant="outline" size="sm" asChild className="h-8 gap-1.5 text-xs">
                <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
                  <GitHubLogo />
                  GitHub
                </a>
              </Button>
              <Button variant="outline" size="sm" asChild className="h-8 gap-1.5 text-xs">
                <a href={DOCKER_HUB_URL} target="_blank" rel="noopener noreferrer">
                  <DockerLogo />
                  Docker Hub
                </a>
              </Button>
            </div>
          </div>

          {/* Tools Column */}
          <div className="grid content-start gap-2.5">
            <p className="text-xs font-semibold tracking-wider text-foreground uppercase">Tools</p>
            <ul className="grid gap-2 text-sm text-muted-foreground">
              {toolFooterLinks.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    className="transition-colors hover:text-primary hover:underline underline-offset-4"
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>

          {/* Learn & Info Column */}
          <div className="grid content-start gap-2.5">
            <p className="text-xs font-semibold tracking-wider text-foreground uppercase">Learn &amp; Info</p>
            <ul className="grid gap-2 text-sm text-muted-foreground">
              {learnFooterLinks.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    className="transition-colors hover:text-primary hover:underline underline-offset-4"
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Copyright & Credits Strip */}
        <div className="border-t border-border/60">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-2 px-4 py-4 text-center text-xs text-muted-foreground sm:flex-row sm:px-6 sm:text-left">
            <p>
              © {new Date().getFullYear()} StablePass · Built by{" "}
              <a
                className="font-medium text-foreground underline-offset-4 transition-colors hover:text-primary hover:underline"
                href="https://www.samdavi.com/"
                target="_blank"
                rel="noreferrer"
              >
                Sam D.
              </a>
            </p>
            <p>Zero tracking · Passwords are never stored</p>
          </div>
        </div>
      </footer>
      <Toaster />
      <PerformanceNotice />
    </div>
  )
}
