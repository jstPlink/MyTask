// MyTask per Amazfit GTR 3 Pro (Zepp OS 1.0): lo stato del timer arriva dal server passando dal telefono (app-side), vedi README.md.
import './shared/device-polyfill'
import { MessageBuilder } from './shared/message'

const appId = 1070421 // lo stesso di app.json
/** Chiave (memoria di sistema dell'orologio) dove resta l'id della sveglia programmata, per poterla annullare alla riapertura. */
const CHIAVE_SVEGLIA = 'mytask_sveglia'

App({
  globalData: {},
  /** `param` = 'sveglia' quando l'ha riaperta la sveglia di sistema (vedi `programmaSveglia` in page/index.js). */
  onCreate(param) {
    this.globalData.daSveglia = param === 'sveglia'
    this.globalData.appId = appId
    this.globalData.chiaveSveglia = CHIAVE_SVEGLIA
    // la mini-app è aperta: la sveglia rimasta (se c'è) non serve più, la vibrazione la fa la pagina
    try {
      const vecchia = hmFS.SysProGetInt(CHIAVE_SVEGLIA)
      if (vecchia) hmApp.alarmCancel(vecchia)
      hmFS.SysProSetInt(CHIAVE_SVEGLIA, 0)
    } catch (e) { /* niente */ }
    const messageBuilder = new MessageBuilder({ appId })
    this.globalData.messageBuilder = messageBuilder
    messageBuilder.connect()
  },
  onDestroy() {
    try { hmSetting.setBrightScreenCancel() } catch (e) { /* lo schermo torna normale */ }
    this.globalData.messageBuilder && this.globalData.messageBuilder.disConnect()
  },
})
