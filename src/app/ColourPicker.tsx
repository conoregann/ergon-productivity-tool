import { useId, useState } from 'react'
import { Check } from 'lucide-react'
import { colours, loadColours, saveColours } from './colours'
import type { ColourChoice } from './colours'

const name = (value: string) => value.charAt(0).toUpperCase() + value.slice(1)

function Swatches<T extends string>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string
  options: readonly T[]
  value: T
  onChange: (value: T) => void
}) {
  const group = useId()
  return (
    <fieldset className="colour-group">
      <legend>{legend}</legend>
      {options.map((option) => (
        <label key={option} title={name(option)} data-colour={option}>
          <input
            type="radio"
            name={group}
            aria-label={name(option)}
            checked={option === value}
            onChange={() => onChange(option)}
          />
          <Check aria-hidden="true" />
        </label>
      ))}
    </fieldset>
  )
}

export function ColourPicker() {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [choice, setChoice] = useState(loadColours)
  function change(next: ColourChoice) {
    setChoice(next)
    saveColours(next)
  }
  return (
    <>
      <button
        type="button"
        className="signout-button"
        aria-label="Colour"
        aria-expanded={open}
        aria-controls={id}
        popoverTarget={id}
      >
        <svg className="colour-icon" viewBox="0 0 20 20" aria-hidden="true">
          <path d="M10 1a9 9 0 0 0 0 18z" />
          <path d="M10 1a9 9 0 0 1 0 18z" />
        </svg>
        <span className="sidebar-label">Colour</span>
      </button>
      <div
        id={id}
        popover="auto"
        role="dialog"
        aria-label="Colour"
        className="colour-panel"
        onToggle={(event) => setOpen(event.newState === 'open')}
      >
        <Swatches
          legend="Primary"
          options={colours}
          value={choice.primary}
          onChange={(primary) =>
            change({
              primary,
              secondary:
                choice.secondary === primary ? 'none' : choice.secondary,
            })
          }
        />
        <Swatches
          legend="Secondary"
          options={[
            'none' as const,
            ...colours.filter((colour) => colour !== choice.primary),
          ]}
          value={choice.secondary}
          onChange={(secondary) => change({ ...choice, secondary })}
        />
      </div>
    </>
  )
}
