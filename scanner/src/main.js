import { scanner } from './scanner.js'
import { sheet } from './common.js'
function apps() {
  if (sheet.open) sheet.close()
  document.dispatchEvent(new Event('pocket-sleep'))
  location.assign('https://violet-phone-studio.leanderlorenzo.chatgpt.site/?demo=scanner#apps')
}
scanner(apps)
