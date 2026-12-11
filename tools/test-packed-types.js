/*
Copyright 2026 Adobe. All rights reserved.
This file is licensed to you under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License. You may obtain a copy
of the License at http://www.apache.org/licenses/LICENSE-2.0
*/

/* eslint aio-lib-cloudmanager-error-codes: "off" */

const fs = require('fs')
const os = require('os')
const path = require('path')
const { execFileSync } = require('child_process')

const root = path.join(__dirname, '..')
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'cloudmanager-types-'))
try {
  // npm can report a different filename when invoked from an npm lifecycle.
  execFileSync('npm', ['pack', '--json', '--pack-destination', temp], { cwd: root })
  const archives = fs.readdirSync(temp).filter(name => name.endsWith('.tgz'))
  if (archives.length !== 1) throw new Error('npm pack did not produce exactly one archive')
  const packageDir = path.join(temp, 'node_modules', '@adobe', 'aio-lib-cloudmanager')
  fs.mkdirSync(packageDir, { recursive: true })
  execFileSync('tar', ['-xzf', path.join(temp, archives[0]), '-C', packageDir, '--strip-components=1'])
  fs.copyFileSync(path.join(root, 'test/types/consumer.ts'), path.join(temp, 'consumer.ts'))
  fs.copyFileSync(path.join(root, 'test/types/consumer.mts'), path.join(temp, 'consumer.mts'))
  fs.copyFileSync(path.join(root, 'test/types/global.ts'), path.join(temp, 'global.ts'))
  fs.writeFileSync(path.join(temp, 'tsconfig.json'), JSON.stringify({
    compilerOptions: { strict: true, noEmit: true, skipLibCheck: false, module: 'node16', moduleResolution: 'node16', target: 'es2020', types: [] },
    files: ['consumer.ts', 'consumer.mts', 'global.ts'],
  }))
  execFileSync(process.execPath, [require.resolve('typescript/bin/tsc'), '-p', temp], { cwd: temp, stdio: 'inherit' })
  console.log('Packed TypeScript consumer passed')
} finally {
  fs.rmSync(temp, { recursive: true, force: true })
}
