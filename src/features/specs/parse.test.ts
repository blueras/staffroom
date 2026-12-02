import { parseSpecJson, parseSpecText } from './parse'

describe('parseSpecText', () => {
  it('reads dotted references and nests them', () => {
    const pts = parseSpecText(['1 Topic one', '1.1 Sub-topic', '1.1.1 First point which carries', 'on to a second line', '1.1.2 Second point', '2 Topic two'].join('\n'))
    expect(pts).toEqual([
      { id: '1', ref: '1', title: 'Topic one' },
      { id: '1.1', ref: '1.1', title: 'Sub-topic', parentRef: '1' },
      { id: '1.1.1', ref: '1.1.1', title: 'First point which carries on to a second line', parentRef: '1.1' },
      { id: '1.1.2', ref: '1.1.2', title: 'Second point', parentRef: '1.1' },
      { id: '2', ref: '2', title: 'Topic two' },
    ])
  })

  it('handles lettered points under a numbered one', () => {
    const pts = parseSpecText(['3.1 Area', '(a) first idea', 'b) second idea', '3.2a another style'].join('\n'))
    expect(pts.map((p) => [p.ref, p.parentRef])).toEqual([
      ['3.1', undefined],
      ['3.1(a)', '3.1'],
      ['3.1(b)', '3.1'],
      ['3.2a', undefined],
    ])
  })

  it('skips page numbers and marks, and keeps the later of two points with the same number', () => {
    const pts = parseSpecText(['Page 4', '12', '1.1 Point (contents)', '1.1 Point', '2 marks for this'].join('\n'))
    expect(pts).toEqual([{ id: '1.1', ref: '1.1', title: 'Point' }])
  })
})

describe('parseSpecJson', () => {
  it('accepts a spec file and rejects anything else', () => {
    const s = parseSpecJson({ board: 'Board', qualification: 'Qual', code: 'X1', points: [{ ref: '1.1', title: 'Point' }] })
    expect(s.points).toEqual([{ id: '1.1', ref: '1.1', title: 'Point' }])
    expect(() => parseSpecJson({ hello: 1 })).toThrow()
    expect(() => parseSpecJson({ points: [] })).toThrow()
  })
})
