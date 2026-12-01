/**
 * Class colours: the Okabe–Ito palette, chosen to stay distinct for colour-blind people.
 * Class codes are always shown as text too, so colour is never the only clue.
 */
export const CLASS_COLOURS: { id: string; name: string; hex: string }[] = [
  { id: 'blue', name: 'Blue', hex: '#0072B2' },
  { id: 'orange', name: 'Orange', hex: '#E69F00' },
  { id: 'green', name: 'Green', hex: '#009E73' },
  { id: 'vermillion', name: 'Red-orange', hex: '#D55E00' },
  { id: 'sky', name: 'Sky blue', hex: '#56B4E9' },
  { id: 'pink', name: 'Pink', hex: '#CC79A7' },
  { id: 'yellow', name: 'Yellow', hex: '#F0E442' },
  { id: 'grey', name: 'Grey', hex: '#999999' },
]

export function classColourHex(id: string | undefined): string {
  return (CLASS_COLOURS.find((c) => c.id === id) ?? CLASS_COLOURS[0]).hex
}
