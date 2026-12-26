import { describe, it, expect } from 'vitest'
import { i18n } from '../index'

type Tree = { [key: string]: string | Tree }

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  return Object.entries(tree).reduce<Record<string, string>>((out, [k, v]) =>
    typeof v === 'string' ? { ...out, [prefix + k]: v } : { ...out, ...flatten(v, `${prefix}${k}.`) }, {})
}
const params = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort()

const messages = i18n.global.messages.value as unknown as Record<string, Tree>
const en = flatten(messages.en)

describe.each(Object.keys(messages).filter(l => l !== 'en'))('locale %s', (locale) => {
  const strings = flatten(messages[locale])

  it('has every English string', () => {
    expect(Object.keys(en).filter(k => !(k in strings))).toEqual([])
  })

  it('uses the same placeholders as English', () => {
    const wrong = Object.keys(en).filter(k => k in strings && params(strings[k]).join() !== params(en[k]).join())
    expect(wrong).toEqual([])
  })
})
