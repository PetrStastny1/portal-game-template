// Whether the player last used the keyboard. Screens move focus to their main control only then: a focus ring that
// appears after a tap, or on load, reads as a fault.

let keyboard = false
document.addEventListener('keydown', () => (keyboard = true), { capture: true })
document.addEventListener('pointerdown', () => (keyboard = false), { capture: true })

export const keyboardInUse = (): boolean => keyboard
