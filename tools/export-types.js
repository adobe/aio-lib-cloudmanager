/*
Copyright 2026 Adobe. All rights reserved.
This file is licensed to you under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License. You may obtain a copy
of the License at http://www.apache.org/licenses/LICENSE-2.0
*/

// tsd-jsdoc emits ambient globals. Turn them into a module without claiming
// that typedefs or the internal CloudManagerAPI class exist at runtime.
/* eslint aio-lib-cloudmanager-error-codes: "off" */

const fs = require('fs')
const path = require('path')
const file = path.join(__dirname, '../types.d.ts')
let source = fs.readFileSync(file, 'utf8')
// Some methods return halfred resources, while others return plain JSON.
// Keep this mapping in sync with the halfred.parse/embeddedArray call sites.
const resources = {
  listPrograms: 'EmbeddedProgram',
  listPipelines: 'Pipeline',
  createExecution: 'PipelineExecution',
  listExecutions: 'PipelineExecution',
  listEnvironments: 'Environment',
  listIpAllowlists: 'IPAllowedList',
  createIpAllowlist: 'IPAllowedList',
  createContentSet: 'ContentSet',
  updateContentSet: 'ContentSet',
  listContentSets: 'ContentSet',
  createContentFlow: 'ContentFlow',
  listContentFlows: 'ContentFlow',
}
for (const [method, model] of Object.entries(resources)) {
  const signature = new RegExp(`(^    ${method}\\([^\\n]*: Promise<)([^\\n]*)(>;)$`, 'm')
  const match = source.match(signature)
  if (!match || !match[2].includes(model)) throw new Error(`Missing resource declaration: ${method}`)
  source = source.replace(signature, (_, start, result, end) => `${start}${result.replace(model, `HalResource<${model}>`)}${end}`)
}
// The implementation accepts either a stream in the logFile position, or a
// file name followed by a stream. Model those two call shapes as overloads.
for (const method of ['getExecutionStepLog', 'tailExecutionStepLog']) {
  const signature = new RegExp(`(^    ${method}\\()([^\\n]*), logFile: string \\| any, outputStream\\?: any(\\): Promise<[^\\n]+;)$`, 'm')
  if (!signature.test(source)) throw new Error(`Missing log declaration: ${method}`)
  source = source.replace(signature, (_, start, args, end) =>
    `${start}${args}, outputStream: LogOutputStream${end}\n${start}${args}, logFile: string | undefined, outputStream: LogOutputStream${end}`)
}
source = source.replace('outputStream: any): Promise<void>;', 'outputStream: LogOutputStream): Promise<void>;')
const typeNames = [...source.matchAll(/^declare (?:type|class|interface) (\w+)/gm)].map(match => match[1])
const functions = ['init', 'getCurrentStep', 'getWaitingStep']
for (const name of functions) {
  if (!new RegExp(`^declare function ${name}\\(`, 'm').test(source)) {
    throw new Error(`Missing public declaration: ${name}`)
  }
}
if (!typeNames.includes('CloudManagerAPI')) throw new Error('Missing CloudManagerAPI declaration')
const extraTypes = `
/** Methods added by halfred to parsed HAL resources. */
type HalResource<T> = T & {
  link(rel: string, index?: number): HalLink | null;
  linkArray(rel: string): HalLink[] | undefined;
  embeddedArray(rel: string): HalResource<Record<string, unknown>>[] | undefined;
  original(): T;
};

/** A Node-compatible writable stream accepted by the log methods. */
type LogOutputStream = {
  write(chunk: any): boolean;
  on(event: string, listener: (...args: any[]) => void): any;
};
`
fs.writeFileSync(file, `${source.trimEnd()}\n${extraTypes}\nexport { ${functions.join(', ')} };\nexport type { ${typeNames.join(', ')}, HalResource, LogOutputStream };\n`)
