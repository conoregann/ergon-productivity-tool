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
  const [choice, setChoice] = useState(loadColours)
  function change(next: ColourChoice) {
    setChoice(next)
    saveColours(next)
  }
  return (
    <>
      <Swatches
        legend="Primary"
        options={colours}
        value={choice.primary}
        onChange={(primary) =>
          change({
            primary,
            secondary: choice.secondary === primary ? 'none' : choice.secondary,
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
    </>
  )
}
