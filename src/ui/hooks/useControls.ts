import { useEffect, useRef } from 'react'

export type Action = 'left' | 'right' | 'pause' | 'faster' | 'slower' | 'stroke' | 'mute'
const KEYS: Record<string, Action> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'pause', KeyP: 'pause', Escape: 'pause', KeyM: 'mute',
  // Presentation clickers and page turners, which can be strapped to a handle.
  PageUp: 'left', PageDown: 'right',
  ArrowUp: 'faster', ArrowDown: 'slower', Enter: 'stroke',
}
const typing = (e: KeyboardEvent) => e.target instanceof HTMLElement && !!e.target.closest('input, textarea, select, [role=dialog]')

/** Reads new presses from a standard controller. Holding a button counts once. */
function gamepadReader() {
  let before: Record<string, boolean> = {}
  return (): Set<string> => {
    const now: Record<string, boolean> = {}
    for (const pad of navigator.getGamepads?.() ?? []) {
      if (!pad) continue
      const b = (i: number) => pad.buttons[i]?.pressed ?? false, x = pad.axes[0] ?? 0, y = pad.axes[1] ?? 0
      now.left ||= b(14) || x < -0.6; now.right ||= b(15) || x > 0.6; now.up ||= b(12) || y < -0.6; now.down ||= b(13) || y > 0.6
      now.a ||= b(0); now.b ||= b(1); now.start ||= b(9)
    }
    const fresh = new Set(Object.keys(now).filter(k => now[k] && !before[k]))
    before = now
    return fresh
  }
}

export function useControls(on: (a: Action) => void, active: boolean) {
  const handler = useRef(on)
  useEffect(() => { handler.current = on })
  useEffect(() => {
    if (!active) return
    const key = (e: KeyboardEvent) => {
      const action = KEYS[e.code]
      if (!action || e.repeat && action !== 'faster' && action !== 'slower' || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return
      if (action === 'stroke' && e.target instanceof HTMLButtonElement) return
      e.preventDefault()
      handler.current(action)
    }
    window.addEventListener('keydown', key)
    const read = gamepadReader()
    read()
    const map: Record<string, Action> = { left: 'left', right: 'right', up: 'faster', down: 'slower', a: 'stroke', start: 'pause' }
    const t = setInterval(() => read().forEach(k => { const a = map[k]; if (a) handler.current(a) }), 30)
    return () => { window.removeEventListener('keydown', key); clearInterval(t) }
  }, [active])
}

/** Lets a controller walk through any screen: directions move the focus, A presses, B goes back. */
export function useGamepadMenus(active: boolean) {
  useEffect(() => {
    if (!active) return
    const read = gamepadReader()
    read()
    const t = setInterval(() => {
      const pressed = read()
      if (!pressed.size) return
      const root = document.querySelector('[role=dialog]') ?? document
      const items = [...root.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), a[href], textarea')].filter(e => e.offsetParent !== null)
      const i = items.indexOf(document.activeElement as HTMLElement)
      if (pressed.has('down') || pressed.has('right')) items[(i + 1) % items.length]?.focus()
      if (pressed.has('up') || pressed.has('left')) items[(i - 1 + items.length) % items.length]?.focus()
      if (pressed.has('a')) (document.activeElement as HTMLElement | null)?.click()
      if (pressed.has('b')) document.querySelector<HTMLElement>('[aria-label=Back]')?.click()
    }, 30)
    return () => clearInterval(t)
  }, [active])
}
