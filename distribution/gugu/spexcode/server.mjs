// SpexCode's program in gugu: serves the tools of tools.js as a small MCP server over stdio. A `tools` module is run by
// gugu itself, which from App interface 29 allows it no subprocess, and this App's work is running `spex`. A command of
// the App's own (the manifest's `node server.mjs`) runs with the person's rights, and the install sheet says so.
// Standard output carries MCP only.
import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import * as tools from './tools.js'

const { version } = JSON.parse(readFileSync(new URL('./manifest.json', import.meta.url), 'utf8'))
const listed = Object.entries(tools).map(([name, { run, ...fields }]) => ({ name, ...fields }))

async function call({ name, arguments: args = {}, _meta }) {
  try {
    if (!Object.hasOwn(tools, name)) throw new Error(`no tool ${name}`)
    // Who called and which working copy are gugu's stamps on the request; `gugu.*` calls inside are that caller's.
    const value = await globalThis.gugu.withCall(_meta, () => tools[name].run(args, { workspaceRoot: _meta?.['gugu/workspaceRoot'] }))
    return { content: [{ type: 'text', text: JSON.stringify(value) }] }
  } catch (error) {
    return { content: [{ type: 'text', text: error.message }], isError: true }
  }
}

const methods = {
  initialize: ({ protocolVersion }) => ({ protocolVersion, capabilities: { tools: {} }, serverInfo: { name: 'spexcode', version } }),
  ping: () => ({}),
  'tools/list': () => ({ tools: listed }),
  'tools/call': call,
}

createInterface({ input: process.stdin }).on('line', async (line) => {
  const { id, method, params } = JSON.parse(line)
  if (id === undefined) return // a notification: no answer
  const answer = Object.hasOwn(methods, method) ? { result: await methods[method](params) } : { error: { code: -32601, message: `no method ${method}` } }
  process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id, ...answer })}\n`)
})
