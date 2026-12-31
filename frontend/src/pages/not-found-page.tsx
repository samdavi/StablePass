import { Link } from "react-router-dom"

import { Button } from "@/components/ui/button"

export function NotFoundPage() {
  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 py-10 text-center">
      <p className="text-sm font-medium text-primary">404</p>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Sorry, the page you were looking for is not on this website.</h1>
      <img
        src="https://media.giphy.com/media/26xBQSVMbdZCRctri/giphy.gif"
        alt="Facepalm"
        className="mx-auto mt-2 rounded-2xl shadow-sm"
      />
      <p className="text-sm text-muted-foreground">
        <a
          className="underline-offset-4 hover:underline"
          href="https://giphy.com/gifs/merriam-webster-26xBQSVMbdZCRctri"
          target="_blank"
          rel="noreferrer"
        >
          Photo credit of Giphy
        </a>
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild>
          <Link to="/">Home</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/generate">Generate a password</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/check">Check a password</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/analyse">Analyse a password</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/understand">Understand passwords</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/news">News</Link>
        </Button>
      </div>
    </div>
  )
}
