import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom"

import { AppShell } from "@/components/app-shell"
import { ScrollToTop } from "@/components/scroll-to-top"
import { TooltipProvider } from "@/components/ui/tooltip"
import { BootstrapProvider } from "@/lib/bootstrap"
import { AboutPage } from "@/pages/about-page"
import { AnalyzePage } from "@/pages/analyze-page"
import { CheckPage } from "@/pages/check-page"
import { ContactPage } from "@/pages/contact-page"
import { GeneratePage } from "@/pages/generate-page"
import { HomePage } from "@/pages/home-page"
import { NewsPage } from "@/pages/news-page"
import { NotFoundPage } from "@/pages/not-found-page"
import { UnderstandPage } from "@/pages/understand-page"

export function App() {
  return (
    <TooltipProvider>
      <BootstrapProvider>
        <BrowserRouter>
          <ScrollToTop />
          <Routes>
            <Route element={<AppShell />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/generate" element={<GeneratePage />} />
              <Route path="/check" element={<CheckPage />} />
              <Route path="/analyse" element={<AnalyzePage />} />
              <Route path="/analyze" element={<AnalyzeRedirect />} />
              <Route path="/understand" element={<UnderstandPage />} />
              <Route path="/news" element={<NewsPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </BootstrapProvider>
    </TooltipProvider>
  )
}

function AnalyzeRedirect() {
  const location = useLocation()
  return <Navigate to={{ pathname: "/analyse", search: location.search, hash: location.hash }} replace state={location.state} />
}

export default App
