/*
Copyright 2026 Adobe. All rights reserved.
This file is licensed to you under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License. You may obtain a copy
of the License at http://www.apache.org/licenses/LICENSE-2.0
*/

const { generate } = require('../tools/generate-jsdoc-types')

test('follows schema references and preserves required and optional properties', () => {
  const schema = {
    definitions: {
      Root: {
        type: 'object',
        required: ['items'],
        properties: {
          items: { type: 'array', items: { $ref: '#/definitions/Child' } },
          count: { type: 'integer' },
          nested: { $ref: '#/definitions/Child' },
        },
      },
      Child: { type: 'object', properties: { name: { type: 'string' } } },
    },
  }
  const result = generate(schema, ['Root'])
  expect(result).toContain('@property {Array.<Child>} items')
  expect(result).toContain('@property {number} [count]')
  expect(result).toContain('@property {Child} [nested]')
  expect(result).toContain('@typedef {object} Child')
})

test('rejects missing references and unsupported schema composition', () => {
  expect(() => generate({ definitions: { Root: { $ref: '#/definitions/Missing' } } }, ['Root'])).toThrow('Missing schema reference')
  expect(() => generate({ definitions: { Root: { allOf: [{ type: 'object' }] } } }, ['Root'])).toThrow('Unsupported schema composition')
})

test('only the documented runtime functions are exported', () => {
  expect(Object.keys(require('../src')).sort()).toEqual(['getCurrentStep', 'getWaitingStep', 'init'])
})
