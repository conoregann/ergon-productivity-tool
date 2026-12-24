import { useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'

/** A button that opens a popover. Choosing a button inside closes it first, so
 * dialogs opened from the menu return focus to the menu button. */
export function Menu({
  label,
  icon,
  children,
}: {
  label: string
  icon: ReactNode
  children: ReactNode
}) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  function place() {
    const { left, right, bottom } = trigger.current!.getBoundingClientRect()
    const { style } = panel.current!
    const fromLeft = left < window.innerWidth / 2
    style.top = `${bottom + 8}px`
    style.left = fromLeft ? `${left}px` : 'auto'
    style.right = fromLeft ? 'auto' : `${window.innerWidth - right}px`
  }
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="icon-button menu-button"
        aria-label={label}
        title={label}
        aria-expanded={open}
        aria-controls={id}
        popoverTarget={id}
      >
        {icon}
      </button>
      <div
        ref={panel}
        id={id}
        popover="auto"
        role="group"
        aria-label={label}
        className="menu-panel"
        onBeforeToggle={(event) => {
          if (event.target === panel.current && event.newState === 'open')
            place()
        }}
        onToggle={(event) => {
          if (event.target === panel.current) setOpen(event.newState === 'open')
        }}
        onClickCapture={(event) => {
          const target = event.target as Element
          // React also sends clicks from dialogs rendered elsewhere.
          if (!panel.current?.contains(target) || !target.closest('button'))
            return
          panel.current.hidePopover()
          trigger.current?.focus()
        }}
      >
        {children}
      </div>
    </>
  )
}
