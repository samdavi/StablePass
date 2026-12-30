import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, type Plugin } from "vite"

const apiProxy = {
  target: "http://127.0.0.1:5000",
  changeOrigin: false,
}

function cssBeforeJs(): Plugin {
  return {
    name: "css-before-js",
    transformIndexHtml: {
      order: "post",
      handler(html) {
        const stylesheets = [...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*>/g)].map((match) => match[0])
        if (!stylesheets.length) {
          return html
        }
        let next = html
        for (const tag of stylesheets) {
          next = next.replace(tag, "")
        }
        const cssTags = stylesheets.join("\n    ")
        if (next.includes("<script type=\"module\"")) {
          return next.replace("<script type=\"module\"", `${cssTags}\n    <script type="module"`)
        }
        return next.replace("</head>", `    ${cssTags}\n  </head>`)
      },
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), cssBeforeJs()],
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
    },
  },
  server: {
    proxy: {
      "/api": apiProxy,
      "/process": apiProxy,
      "/process-stream": apiProxy,
      "/processchecker": apiProxy,
      "/processchecker-stream": apiProxy,
    },
  },
})
