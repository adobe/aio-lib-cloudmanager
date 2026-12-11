/*
Copyright 2020 Adobe. All rights reserved.
This file is licensed to you under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License. You may obtain a copy
of the License at http://www.apache.org/licenses/LICENSE-2.0
Unless required by applicable law or agreed to in writing, software distributed under
the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR REPRESENTATIONS
OF ANY KIND, either express or implied. See the License for the specific language
governing permissions and limitations under the License.
*/

/* eslint aio-lib-cloudmanager-error-codes: "off" */

const fs = require('fs')
const https = require('https')
const path = require('path')
const yaml = require('js-yaml')

// These are the SDK's public starting points, not an exhaustive list. Every
// schema they reference is included automatically, including HAL link schemas.
const seedDefinitions = ['EmbeddedProgram', 'Pipeline', 'PipelinePhase', 'PipelineExecution', 'PipelineStepMetrics', 'Metric', 'Environment',
  'LogOptionRepresentation', 'Variable', 'PipelineExecutionStepState', 'IPAllowedListBinding', 'IPAllowedList', 'ContentSet', 'ContentFlow', 'NewContentSet', 'ContentFlowInput']

const header = `/*
Copyright 2020 Adobe. All rights reserved.
This file is licensed to you under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License. You may obtain a copy
of the License at http://www.apache.org/licenses/LICENSE-2.0
Unless required by applicable law or agreed to in writing, software distributed under
the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR REPRESENTATIONS
OF ANY KIND, either express or implied. See the License for the specific language
governing permissions and limitations under the License.
*/

/*
 * THIS FILE IS GENERATED. DO NOT EDIT BY HAND.
 * Refresh with: npm run generate-jsdoc-types -- path/to/api.yaml
 * Or pass the HTTPS URL of the upstream Swagger specification.
 * Without a schema argument, the checked-in JSDoc is used offline unchanged.
 * Manually created types should go in types.jsdoc.js.
 */

/* eslint jsdoc/require-property-description: "off" */
`

const identifier = /^[A-Za-z_$][\w$]*$/
const description = value => String(value).replace(/\*\//g, '* /').replace(/\s+/g, ' ').trim()

/**
 * Generate JSDoc from a parsed Swagger schema.
 *
 * @param {object} api parsed schema
 * @param {string[]} [seeds] root definitions to include
 * @returns {string} generated JavaScript source
 */
function generate (api, seeds = seedDefinitions) {
  const definitions = api && (api.definitions || (api.components && api.components.schemas))
  if (!definitions || typeof definitions !== 'object') throw new Error('Schema has no definitions')

  const names = []
  const visited = new Set()
  const refPrefix = api.definitions ? '#/definitions/' : '#/components/schemas/'

  function resolveRef (ref) {
    if (typeof ref !== 'string' || !ref.startsWith(refPrefix)) throw new Error(`Unsupported schema reference: ${ref}`)
    let name
    try {
      name = decodeURIComponent(ref.slice(refPrefix.length)).replace(/~1/g, '/').replace(/~0/g, '~')
    } catch (error) {
      throw new Error(`Invalid schema reference: ${ref}`)
    }
    if (!Object.prototype.hasOwnProperty.call(definitions, name)) throw new Error(`Missing schema reference: ${ref}`)
    if (!identifier.test(name)) throw new Error(`Unsupported schema name: ${name}`)
    return name
  }

  function visit (name) {
    if (!Object.prototype.hasOwnProperty.call(definitions, name)) throw new Error(`Missing schema definition: ${name}`)
    if (!identifier.test(name)) throw new Error(`Unsupported schema name: ${name}`)
    if (visited.has(name)) return
    visited.add(name)
    names.push(name)
    scan(definitions[name])
  }

  function scan (schema) {
    if (!schema || typeof schema !== 'object') return
    if (schema.$ref !== undefined) visit(resolveRef(schema.$ref))
    // Schema-bearing fields only: examples and defaults may contain literal $ref keys.
    for (const child of Object.values(schema.properties || {})) scan(child)
    if (schema.items) scan(schema.items)
    if (schema.additionalProperties && typeof schema.additionalProperties === 'object') scan(schema.additionalProperties)
    for (const key of ['allOf', 'oneOf', 'anyOf']) {
      if (schema[key]) {
        for (const child of schema[key]) scan(child)
        throw new Error(`Unsupported schema composition: ${key}`)
      }
    }
  }

  seeds.forEach(visit)

  function typeOf (schema) {
    if (!schema || typeof schema !== 'object') return '*'
    if (schema['x-jsdoc-type']) return schema['x-jsdoc-type']
    if (schema.$ref !== undefined) return resolveRef(schema.$ref)
    switch (schema.type) {
      case 'integer':
      case 'number': return 'number'
      case 'string':
      case 'boolean': return schema.type
      case 'array': return `Array.<${typeOf(schema.items)}>`
      case 'object':
      case undefined: {
        if (schema.additionalProperties && typeof schema.additionalProperties === 'object') {
          return `object.<string, ${typeOf(schema.additionalProperties)}>`
        }
        return 'object'
      }
      default: throw new Error(`Unsupported schema type: ${schema.type}`)
    }
  }

  function propertyLines (schema, prefix = '') {
    const lines = []
    const required = new Set(schema.required || [])
    for (const [name, property] of Object.entries(schema.properties || {})) {
      if (!identifier.test(name)) throw new Error(`Unsupported property name: ${prefix}${name}`)
      const propertyName = prefix + name
      let type = typeOf(property)
      const inline = !property.$ref && (property.type === 'object' || (!property.type && property.properties))
      const inlineArray = property.type === 'array' && property.items && !property.items.$ref && property.items.properties
      const nested = inline ? property : inlineArray ? property.items : null
      const hasUnsafeKeys = nested && Object.keys(nested.properties || {}).some(key => !identifier.test(key))
      if (hasUnsafeKeys) {
        // HAL relation names contain URLs. Retain their common value type without
        // emitting invalid dotted property names; all references were scanned above.
        const types = [...new Set(Object.values(nested.properties).map(typeOf))]
        const valueType = types.length === 1 ? types[0] : '*'
        type = `object.<string, ${valueType}>`
        if (inlineArray) type = `Array.<${type}>`
      }
      const optionalName = required.has(name) ? propertyName : `[${propertyName}]`
      const text = property.description ? ` - ${description(property.description)}` : ''
      lines.push(` * @property {${type}} ${optionalName}${text}`)
      if (nested && !hasUnsafeKeys && !nested.additionalProperties) {
        lines.push(...propertyLines(nested, `${propertyName}${inlineArray ? '[]' : ''}.`))
      }
    }
    return lines
  }

  const blocks = names.map(name => {
    let schema = definitions[name]
    // These fields are present in recorded SDK responses but absent from the
    // response schemas. Keep them separate from the upstream schema itself.
    const observed = {
      ContentSet: { description: { type: 'string', description: 'Description of the content set' } },
      ContentFlow: {
        contentFlowId: { type: 'string', description: 'Identifier of the content flow' },
        programId: { type: 'string', description: 'Identifier of the program' },
        internalStatus: { type: 'string', description: 'Internal status of the flow' },
        createdAt: { type: 'string', description: 'Creation time' },
        updatedAt: { type: 'string', description: 'Last update time' },
      },
    }
    if (observed[name]) schema = { ...schema, properties: { ...schema.properties, ...observed[name] } }
    if (name === 'IPAllowedList' || name === 'IPAllowedListBinding') {
      // Older SDK fixtures represent these API identifiers as strings, while
      // the current schema describes numeric IDs.
      const properties = { ...schema.properties }
      for (const key of ['id', 'programId', 'ipAllowListId', 'environmentId']) {
        if (properties[key]) properties[key] = { ...properties[key], 'x-jsdoc-type': 'number|string' }
      }
      schema = { ...schema, properties }
    }
    const lines = ['/**']
    if (schema.description) lines.push(` * ${description(schema.description)}`, ' *')
    lines.push(` * @typedef {${typeOf(schema)}} ${name}`)
    lines.push(...propertyLines(schema))
    lines.push(' */')
    return lines.join('\n')
  })
  return `${header}\n${blocks.join('\n\n')}\n`
}

module.exports = { generate, seedDefinitions }

if (require.main === module) {
  const writeSchema = input => {
    const api = yaml.load(input)
    const output = generate(api)
    fs.writeFileSync(path.join(__dirname, '../src/sdktypes.jsdoc.js'), output)
  }
  const fail = error => {
    console.error(error.message)
    process.exitCode = 1
  }
  try {
    if (process.argv.length === 2) {
      console.error('Using checked-in SDK types; pass a schema path or HTTPS URL to refresh them.')
    } else if (process.argv.length !== 3) {
      throw new Error('Usage: node tools/generate-jsdoc-types.js [path/to/api.yaml | https://...]')
    } else if (process.argv[2].startsWith('https://')) {
      https.get(process.argv[2], response => {
        if (response.statusCode !== 200) {
          response.resume()
          fail(new Error(`Schema request failed: HTTP ${response.statusCode}`))
          return
        }
        let input = ''
        response.setEncoding('utf8')
        response.on('data', chunk => { input += chunk })
        response.on('error', fail)
        response.on('end', () => {
          try { writeSchema(input) } catch (error) { fail(error) }
        })
      }).on('error', fail)
    } else {
      writeSchema(fs.readFileSync(process.argv[2], 'utf8'))
    }
  } catch (error) {
    fail(error)
  }
}
