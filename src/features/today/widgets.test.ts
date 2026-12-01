import { compareVersions, newSince } from '../../app/changelog'
import { greeting, moveWidget, widgetLayout, WIDGETS } from './widgets'

describe('Today widgets', () => {
  it('uses the default order for a new user', () => {
    expect(widgetLayout([]).map((w) => w.id)).toEqual(WIDGETS.map((w) => w.id))
  })

  it('keeps the saved order, drops unknown widgets and adds new ones at the end', () => {
    const layout = widgetLayout([
      { id: 'todos', hidden: false },
      { id: 'gone', hidden: false },
      { id: 'lessons', hidden: true },
    ])
    expect(layout.slice(0, 2)).toEqual([
      { id: 'todos', hidden: false },
      { id: 'lessons', hidden: true },
    ])
    expect(layout).toHaveLength(WIDGETS.length)
  })

  it('moves widgets up and down but not off the ends', () => {
    expect(moveWidget(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c'])
    expect(moveWidget(['a', 'b', 'c'], 2, 1)).toEqual(['a', 'b', 'c'])
  })

  it('greets by time of day', () => {
    expect(greeting(7)).toBe('Good morning')
    expect(greeting(13)).toBe('Good afternoon')
    expect(greeting(19)).toBe('Good evening')
  })
})

describe('what’s new', () => {
  it('compares versions', () => {
    expect(compareVersions('0.10.0', '0.9.0')).toBe(1)
    expect(compareVersions('1.0.0', '1.0.0')).toBe(0)
  })
  it('shows only what is new since the last version seen', () => {
    expect(newSince('0.3.0').every((e) => compareVersions(e.version, '0.3.0') > 0)).toBe(true)
    expect(newSince('99.0.0')).toEqual([])
  })
})
