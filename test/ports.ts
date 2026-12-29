// One range of ports for a test invocation. Keep the original CI ports unless the run chooses another base.
const base = Number(process.env.TEST_PORT_BASE ?? 3200)
if (!Number.isInteger(base) || base < 1024 || base > 65535)
  throw new Error('TEST_PORT_BASE must be a port number between 1024 and 65535')

function portAt(offset: number) {
  const port = base + offset
  if (!Number.isInteger(port) || port > 65535)
    throw new Error(`TEST_PORT_BASE leaves no valid port for offset ${offset}`)
  return port
}

export const appPort = portAt(0)
export const partsPort = portAt(1)
export const replacementPort = (worker: number) => portAt(100 + worker)
export const replacementRedisPort = (worker: number) => portAt(200 + worker)
export const unitPort = (worker: number) => portAt(1000 + worker * 100)
