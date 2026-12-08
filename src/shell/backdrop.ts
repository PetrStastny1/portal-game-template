// The full-window picture behind the frame: one artwork for landscape and one for portrait windows. A game replaces
// the two files in src/assets.

import landscape from '../assets/backdrop-landscape.svg'
import portrait from '../assets/backdrop-portrait.svg'

export function createBackdrop(): HTMLElement {
  const picture = document.createElement('picture')
  picture.className = 'backdrop'
  picture.setAttribute('aria-hidden', 'true')
  const portraitSource = document.createElement('source')
  portraitSource.media = '(orientation: portrait)'
  portraitSource.srcset = portrait
  const image = document.createElement('img')
  image.src = landscape
  image.alt = ''
  image.decoding = 'async'
  picture.append(portraitSource, image)
  return picture
}
