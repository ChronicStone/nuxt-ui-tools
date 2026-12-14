import { describe, expect, it } from 'vitest'

import {
  addTags,
  findInvalidTags,
  hasTagSeparator,
  resolveTagItemRules,
  splitTagText,
} from '#ui-tools/form/fields/tag/items'

const messages = { email: 'Invalid email address' }
const plain = resolveTagItemRules(undefined, messages)
const email = resolveTagItemRules({ format: 'email' }, messages)
const siret = resolveTagItemRules(
  {
    normalize: (raw) => raw.replace(/[\s.]+/gu, '') || null,
    validate: (value) => /^\d{14}$/u.test(value) || 'A SIRET has 14 digits',
  },
  messages,
)

describe('tag item rules', () => {
  it('trims text and drops blank text', () => {
    expect(plain.normalize('  urgent ')).toBe('urgent')
    expect(plain.normalize('   ')).toBeNull()
    expect(plain.validate('anything')).toBeNull()
  })

  it('lowercases e-mails, strips mailto and checks the address', () => {
    expect(email.normalize(' Anne.Martin@Example.FR ')).toBe('anne.martin@example.fr')
    expect(email.normalize('mailto:Bob@x.fr')).toBe('bob@x.fr')
    expect(email.validate('anne@example.fr')).toBeNull()
    expect(email.validate('jean.dupont@')).toBe('Invalid email address')
    expect(email.validate('no-at-sign.fr')).toBe('Invalid email address')
    expect(email.validate('a@b.c')).toBe('Invalid email address')
  })

  it('runs the field normalize after the format and returns its validate message', () => {
    expect(siret.normalize('812 345 678 00015')).toBe('81234567800015')
    expect(siret.normalize(' . ')).toBeNull()
    expect(siret.validate('81234567800015')).toBeNull()
    expect(siret.validate('8123')).toBe('A SIRET has 14 digits')
  })

  it('runs the format check before the field check', () => {
    const rules = resolveTagItemRules(
      { format: 'email', validate: (value) => value.endsWith('.fr') || 'French addresses only' },
      messages,
    )
    expect(rules.validate('bad')).toBe('Invalid email address')
    expect(rules.validate('anne@example.com')).toBe('French addresses only')
    expect(rules.validate('anne@example.fr')).toBeNull()
  })
})

describe('splitting pasted text', () => {
  it('splits on commas, semicolons, line breaks and tabs', () => {
    expect(splitTagText('a@x.fr; b@y.fr\nc@z.fr,d@w.fr\r\ne@v.fr\tf@u.fr')).toEqual([
      'a@x.fr',
      'b@y.fr',
      'c@z.fr',
      'd@w.fr',
      'e@v.fr',
      'f@u.fr',
    ])
  })

  it('drops blank parts', () => {
    expect(splitTagText(' a ,, ;\n\n b ;')).toEqual(['a', 'b'])
  })

  it('tells a list from a single value', () => {
    expect(hasTagSeparator('a@x.fr; b@y.fr')).toBe(true)
    expect(hasTagSeparator('a@x.fr\nb@y.fr')).toBe(true)
    expect(hasTagSeparator('a@x.fr')).toBe(false)
  })
})

describe('adding tags', () => {
  it('normalizes, then drops duplicates of existing and of new values', () => {
    const result = addTags(
      ['anne@example.fr'],
      ['ANNE@example.fr', ' bob@x.fr', 'Bob@X.fr', 'carl@y.fr'],
      { normalize: email.normalize },
    )
    expect(result.values).toEqual(['anne@example.fr', 'bob@x.fr', 'carl@y.fr'])
    expect(result.added).toEqual(['bob@x.fr', 'carl@y.fr'])
    expect(result.skipped).toEqual(['ANNE@example.fr', 'Bob@X.fr'])
  })

  it('keeps invalid values, so they show as invalid tags', () => {
    expect(addTags([], ['jean.dupont@'], { normalize: email.normalize }).values).toEqual([
      'jean.dupont@',
    ])
  })

  it('drops blank text and stops at max', () => {
    const result = addTags(['a'], ['  ', 'b', 'c', 'd'], { max: 3, normalize: plain.normalize })
    expect(result.values).toEqual(['a', 'b', 'c'])
    expect(result.skipped).toEqual(['  ', 'd'])
  })

  it('keeps only accepted values', () => {
    const result = addTags([], ['Billing', 'Unknown'], {
      accept: (value) => value === 'Billing',
      normalize: plain.normalize,
    })
    expect(result.values).toEqual(['Billing'])
    expect(result.skipped).toEqual(['Unknown'])
  })

  it('never changes the current list', () => {
    const current = ['a'] as const
    addTags(current, ['b'], { normalize: plain.normalize })
    expect(current).toEqual(['a'])
  })
})

describe('invalid tags', () => {
  it('lists every invalid value with its index and message, in order', () => {
    expect(
      findInvalidTags(['anne@example.fr', 'bad', 'bob@x.fr', 'worse@'], email.validate),
    ).toEqual([
      { index: 1, message: 'Invalid email address', value: 'bad' },
      { index: 3, message: 'Invalid email address', value: 'worse@' },
    ])
  })
})
