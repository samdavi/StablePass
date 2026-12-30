import { useEffect, useRef, useState } from "react"
import { NavLink, Outlet } from "react-router-dom"
import {
  BookOpenIcon,
  InfoIcon,
  MailIcon,
  MenuIcon,
  MoonIcon,
  NewspaperIcon,
  SearchIcon,
  ShieldCheckIcon,
  SparklesIcon,
  SunIcon,
} from "lucide-react"

import { GitHubLogo, StablePassLogo } from "@/components/brand-icons"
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
import { cn } from "@/lib/utils"

const links = [
  { to: "/generate", label: "Generate", icon: SparklesIcon },
  { to: "/check", label: "Check", icon: SearchIcon },
  { to: "/analyse", label: "Analyse", icon: ShieldCheckIcon },
  { to: "/understand", label: "Understand", icon: BookOpenIcon },
  { to: "/news", label: "News", icon: NewspaperIcon },
  { to: "/about", label: "About", icon: InfoIcon },
  { to: "/contact", label: "Contact", icon: MailIcon },
]

const GITHUB_URL = "https://github.com/samdavi/StablePass"

export function AppShell() {
  const { theme, setTheme } = useTheme()
  const [menuOpen, setMenuOpen] = useState(false)
  const headerRef = useRef<HTMLElement | null>(null)
  const isDark =
    theme === "dark" ||
    (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches)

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
    <div className="flex min-h-svh flex-col">
      <header ref={headerRef} className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <NavLink to="/" className="flex min-w-0 items-center gap-2 font-semibold tracking-tight">
            <StablePassLogo className="size-9 shrink-0" />
            <span className="truncate">StablePass</span>
          </NavLink>
          <nav className="hidden items-center gap-1 lg:flex">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === "/generate"}
                className={({ isActive }) =>
                  cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition-colors",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )
                }
              >
                <link.icon className="size-3.5" />
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="outline" size="icon" asChild>
                  <a
                    href={GITHUB_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Contribute"
                  >
                    <GitHubLogo />
                  </a>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Contribute</TooltipContent>
            </Tooltip>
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
                <Button variant="outline" size="icon" className="lg:hidden" aria-label="Open menu">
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
                        "rounded-xl px-3 py-2.5 text-sm",
                        isActive ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                      )
                    }
                  >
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
      </header>
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8">
        <Outlet />
      </main>
      <footer className="border-t border-border/70 px-4 py-6 text-center text-sm text-muted-foreground">
        Created by{" "}
        <a className="underline-offset-4 hover:underline" href="https://www.samdavi.com/" target="_blank" rel="noreferrer">
          Sam D.
        </a>
      </footer>
      <Toaster />
      <PerformanceNotice />
    </div>
  )
}
