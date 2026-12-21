// Chrome only: a hidden extension page that can write to the clipboard for the
// service worker. Never sees the LinkedIn page.
import { api } from "./browser"
import { COPY_MSG } from "./core/menu"

api.runtime.onMessage.addListener((msg: { type?: string; text?: string }, _sender, reply) => {
  if (msg?.type !== COPY_MSG) return
  const ta = document.createElement("textarea")
  ta.value = msg.text ?? ""
  document.body.appendChild(ta)
  ta.select()
  const ok = document.execCommand("copy")
  ta.remove()
  reply(ok)
})
