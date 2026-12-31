/** Lightweight zero-dependency canvas confetti burst originating from a DOM element. */

type Particle = {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  color: string
  rotation: number
  vr: number
  opacity: number
  shape: "rect" | "circle"
}

const COLORS = [
  "#0f766e", // StablePass teal
  "#14b8a6", // bright teal
  "#10b981", // emerald
  "#f59e0b", // amber/gold
  "#38bdf8", // sky
  "#fb7185", // coral
  "#a78bfa", // violet
]

export function launchConfettiFromElement(element: HTMLElement | null) {
  if (!element || typeof window === "undefined") {
    return
  }
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    return
  }

  const rect = element.getBoundingClientRect()
  const canvas = document.createElement("canvas")
  canvas.width = window.innerWidth
  canvas.height = window.innerHeight
  canvas.style.position = "fixed"
  canvas.style.inset = "0"
  canvas.style.width = "100vw"
  canvas.style.height = "100vh"
  canvas.style.pointerEvents = "none"
  canvas.style.zIndex = "9999"
  document.body.appendChild(canvas)

  const ctx = canvas.getContext("2d")
  if (!ctx) {
    canvas.remove()
    return
  }

  const particleCount = 68
  const particles: Particle[] = []
  for (let i = 0; i < particleCount; i += 1) {
    // Spread launch points across the top edge of the input box
    const t = Math.random()
    const x = rect.left + rect.width * (0.1 + 0.8 * t)
    const y = rect.top + rect.height * 0.35
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.35
    const speed = 4.5 + Math.random() * 6.5
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1.5,
      size: 5 + Math.random() * 5,
      color: COLORS[i % COLORS.length],
      rotation: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.25,
      opacity: 1,
      shape: i % 4 === 0 ? "circle" : "rect",
    })
  }

  const startTime = performance.now()
  const duration = 1800

  function frame(now: number) {
    if (!ctx) {
      canvas.remove()
      return
    }
    const elapsed = now - startTime
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    let alive = false
    for (const p of particles) {
      p.x += p.vx
      p.y += p.vy
      p.vx *= 0.985
      p.vy = p.vy * 0.985 + 0.24 // gravity
      p.rotation += p.vr
      if (elapsed > duration * 0.55) {
        p.opacity = Math.max(0, 1 - (elapsed - duration * 0.55) / (duration * 0.45))
      }
      if (p.opacity > 0.01 && p.y < canvas.height + 24) {
        alive = true
        ctx.save()
        ctx.globalAlpha = p.opacity
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rotation)
        ctx.fillStyle = p.color
        if (p.shape === "circle") {
          ctx.beginPath()
          ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2)
          ctx.fill()
        } else {
          ctx.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6)
        }
        ctx.restore()
      }
    }

    if (alive && elapsed < duration + 200) {
      window.requestAnimationFrame(frame)
    } else {
      canvas.remove()
    }
  }

  window.requestAnimationFrame(frame)
}
