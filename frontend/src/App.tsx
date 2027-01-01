import { lazy, Suspense } from "react"
import { createBrowserRouter, Navigate, RouterProvider, useLocation } from "react-router-dom"

import { AppShell } from "@/components/app-shell"
import { ScrollToTop } from "@/components/scroll-to-top"
import { TooltipProvider } from "@/components/ui/tooltip"
import { BootstrapProvider } from "@/lib/bootstrap"
import { AboutPage } from "@/pages/about-page"
import { AnalyzePage } from "@/pages/analyze-page"
import { CheckPage } from "@/pages/check-page"
import { CompliancePage } from "@/pages/compliance-page"
import { DevPage } from "@/pages/dev-page"
import { GeneratePage } from "@/pages/generate-page"
import { HomePage } from "@/pages/home-page"
import { NewsPage } from "@/pages/news-page"
import { NotFoundPage } from "@/pages/not-found-page"
import { UnderstandPage } from "@/pages/understand-page"

const GamePage = lazy(() => import("@/pages/game-page"))

function RootLayout() {
  return (
    <>
      <ScrollToTop />
      <AppShell />
    </>
  )
}

function AnalyzeRedirect() {
  const location = useLocation()
  return (
    <Navigate
      to={{ pathname: "/analyse", search: location.search, hash: location.hash }}
      replace
      state={location.state}
    />
  )
}

const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      { path: "/", element: <HomePage /> },
      { path: "/generate", element: <GeneratePage /> },
      { path: "/check", element: <CheckPage /> },
      { path: "/analyse", element: <AnalyzePage /> },
      { path: "/analyze", element: <AnalyzeRedirect /> },
      { path: "/compliance", element: <CompliancePage /> },
      { path: "/understand", element: <UnderstandPage /> },
      {
        path: "/quiz",
        element: (
          <Suspense
            fallback={
              <div className="grid place-items-center py-20 text-sm text-muted-foreground">
                Loading Crack the Vault…
              </div>
            }
          >
            <GamePage />
          </Suspense>
        ),
      },
      { path: "/play", element: <Navigate to="/quiz" replace /> },
      { path: "/news", element: <NewsPage /> },
      { path: "/dev", element: <DevPage /> },
      { path: "/about", element: <AboutPage /> },
      { path: "/contact", element: <Navigate to="/about#contact" replace /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
])

export function App() {
  return (
    <TooltipProvider>
      <BootstrapProvider>
        <RouterProvider router={router} />
      </BootstrapProvider>
    </TooltipProvider>
  )
}

export default App
