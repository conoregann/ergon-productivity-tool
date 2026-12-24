/** A labelled colour for each importance tier. Untiered tasks show nothing. */
export function Priority({ value }: { value: string }) {
  if (value === 'none') return null
  return (
    <span className={`priority priority-${value}`}>
      {value.charAt(0).toUpperCase() + value.slice(1)}
    </span>
  )
}
