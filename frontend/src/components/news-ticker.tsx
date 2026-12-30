import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { NewspaperIcon } from "lucide-react"

import { loadNews, type NewsHeadline } from "@/lib/api"
import { formatNewsDate } from "@/lib/news"

export function NewsTicker() {
  const [headlines, setHeadlines] = useState<NewsHeadline[]>([])

  useEffect(() => {
    let cancelled = false
    loadNews()
      .then((payload) => {
        if (!cancelled) {
          setHeadlines(payload.headlines || [])
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHeadlines([])
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  const loop = headlines.length ? [...headlines, ...headlines] : []

  return (
    <div className="news-ticker border-t border-border/70 bg-background/55 backdrop-blur-xl" aria-label="Breach and password leak headlines">
      <Link to="/news" className="news-ticker-news">
        <NewspaperIcon className="size-3.5" />
        News
      </Link>
      {loop.length ? (
        <div className="news-ticker-viewport">
          <div
            className="news-ticker-track"
            style={{ animationDuration: `${Math.max(headlines.length * 28, 360)}s` }}
          >
            {loop.map((item, index) => (
              <a
                key={`${item.url}-${index}`}
                className="news-ticker-item"
                href={item.url}
                target="_blank"
                rel="noreferrer"
              >
                <span className="news-ticker-date">{formatNewsDate(item.publishedAt)}</span>
                <span className="news-ticker-source">{item.source}</span>
                <span>{item.title}</span>
              </a>
            ))}
          </div>
        </div>
      ) : (
        <p className="news-ticker-empty">Open News to browse the latest leak and breach headlines.</p>
      )}
    </div>
  )
}
