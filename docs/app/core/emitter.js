// Copied from src/ by scripts/sync-core.mjs. Edit the file in src/ instead.
// A tiny event emitter shared by the relay, pairing and room modules.

export class Emitter {
  constructor() {
    this._handlers = new Map();
  }

  /** Adds a listener and returns a function that removes it. */
  on(type, fn) {
    if (!this._handlers.has(type)) this._handlers.set(type, new Set());
    this._handlers.get(type).add(fn);
    return () => this._handlers.get(type)?.delete(fn);
  }

  emit(type, ...args) {
    for (const fn of this._handlers.get(type) || []) {
      try {
        fn(...args);
      } catch (err) {
        if (type !== 'error') this.emit('error', err);
      }
    }
  }
}
