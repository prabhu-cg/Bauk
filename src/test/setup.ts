import '@testing-library/jest-dom/vitest'
import 'fake-indexeddb/auto'

// jsdom has no <dialog> modal support; emulate open state so overlays can be tested.
if (typeof HTMLDialogElement !== 'undefined' && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new Event('close')) }
}
