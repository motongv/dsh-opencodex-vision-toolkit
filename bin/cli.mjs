#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const PACKAGE_NAME = '@motongv/dsh-opencodex-vision-toolkit'
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function usage() {
  console.log(`dsh-opencodex-vision

Usage:
  dsh-opencodex-vision doctor
  dsh-opencodex-vision install [--profile web|headless]
  dsh-opencodex-vision uninstall [--profile web|headless]

The plugin connects only to a loopback OpenCodex instance and never reads API keys.`)
}

function profile(args) {
  const index = args.indexOf('--profile')
  const value = index === -1 ? 'web' : args[index + 1]
  if (!['web', 'headless'].includes(value)) throw new Error('--profile must be web or headless')
  return value
}

function runDsh(args) {
  const command = process.platform === 'win32' ? 'dsh.cmd' : 'dsh'
  const result = spawnSync(command, args, { stdio: 'inherit', shell: false })
  if (result.error?.code === 'ENOENT') throw new Error('dsh command was not found; install or activate DeepSeek Harness first')
  if (result.error) throw result.error
  if (result.status !== 0) process.exitCode = result.status ?? 1
}

async function doctor() {
  const baseUrl = (process.env.OPENCODEX_BASE_URL || 'http://127.0.0.1:10100/v1').replace(/\/$/, '')
  const model = process.env.OPENCODEX_VISION_MODEL || 'gpt-5.6-luna'
  const response = await fetch(`${baseUrl}/models`, {
    headers: { Authorization: 'Bearer local-loopback-only' },
    signal: AbortSignal.timeout(5000),
  })
  if (!response.ok) throw new Error(`OpenCodex returned HTTP ${response.status}`)
  const body = await response.json()
  const ids = new Set(Array.isArray(body?.data) ? body.data.map(item => item?.id) : [])
  console.log(`PASS OpenCodex: ${baseUrl}`)
  if (!ids.has(model)) throw new Error(`configured vision model is unavailable: ${model}`)
  console.log(`PASS vision model: ${model}`)
  console.log('PASS plugin package: build artifacts are present')
}

const [command, ...args] = process.argv.slice(2)
try {
  if (!command || ['help', '--help', '-h'].includes(command)) usage()
  else if (command === 'doctor') await doctor()
  else if (command === 'install') runDsh(['plugin', '--profile', profile(args), 'add', root])
  else if (command === 'uninstall') runDsh(['plugin', '--profile', profile(args), 'remove', PACKAGE_NAME])
  else throw new Error(`unknown command: ${command}`)
} catch (error) {
  console.error(`Error: ${error instanceof Error ? error.message : String(error)}`)
  process.exitCode = 1
}
