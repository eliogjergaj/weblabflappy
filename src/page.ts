/** The game as a page of its own (index.html). ?lang=en switches the language. */
import { createGame } from './weblab-flappy/index.ts'

const locale = new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'sq'
document.documentElement.lang = locale
const game = createGame(document.getElementById('weblab-flappy')!, {
  locale,
  languageSwitch: true,
  autoFocus: true,
  gamesUrl: document.documentElement.dataset.games === 'none' ? undefined : locale === 'en' ? '/en/games' : '/games',
})
if (import.meta.env.DEV) Object.assign(window, { game })
