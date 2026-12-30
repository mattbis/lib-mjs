import ChalkPack from './chalkpack.mjs'

export { ChalkPack }
export default ChalkPack

/**
 * Convenience factory for creating a configured ChalkPack logger instance.
 */
export function createLogger(options = {}) {
    return new ChalkPack(options)
}
