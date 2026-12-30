/**
 * Fixed-capacity circular rolling buffer (unbounded when limit is omitted).
 */
export class CircularBuffer {
    #items = []
    #limit

    constructor(limit = undefined) {
        if (limit !== undefined && (!Number.isInteger(limit) || limit < 1)) {
            throw new RangeError('CircularBuffer limit must be a positive integer')
        }
        this.#limit = limit
    }

    get limit() {
        return this.#limit
    }

    get length() {
        return this.#items.length
    }

    push(item) {
        if (this.#limit !== undefined && this.#items.length >= this.#limit) {
            this.#items.shift()
        }
        this.#items.push(item)
        return this.#items.length
    }

    last() {
        return this.#items.length > 0 ? this.#items[this.#items.length - 1] : undefined
    }

    toArray() {
        return [...this.#items]
    }

    /**
     * Yield arrays of at most `chunkSize` items for batched persistence.
     */
    chunks(chunkSize = 50) {
        if (!Number.isInteger(chunkSize) || chunkSize < 1) {
            throw new RangeError('chunkSize must be a positive integer')
        }
        const batches = []
        for (let i = 0; i < this.#items.length; i += chunkSize) {
            batches.push(this.#items.slice(i, i + chunkSize))
        }
        return batches
    }

    drain() {
        const copy = [...this.#items]
        this.#items.length = 0
        return copy
    }

    clear() {
        this.#items.length = 0
    }
}
