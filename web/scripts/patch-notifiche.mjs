// Il plugin delle notifiche mostra ogni notifica con un id suo, quindi quelle quotidiane della stessa nota si accumulano. Qui si
// aggiunge al plugin, prima che ne mostri una, la rimozione di quelle già a schermo con lo stesso gruppo «voce:<id>» (lo mette
// lib/native.ts). Gira da solo prima di `npx cap sync` (vedi package.json); si può rilanciare senza effetti.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const radice = dirname(createRequire(import.meta.url).resolve('@capacitor/local-notifications/package.json'));
const file = join(radice, 'android/src/main/kotlin/com/capacitorjs/plugins/localnotifications/TimedNotificationPublisher.kt');
const segno = '// MyTask: una sola notifica per nota';
const prima = 'notificationManager.notify(id, notification)';

const testo = readFileSync(file, 'utf8');
if (!testo.includes(segno)) {
  if (!testo.includes(prima)) throw new Error(`patch-notifiche: il plugin è cambiato, riga non trovata in ${file}`);
  const aggiunta = [
    segno,
    'notification.group?.takeIf { it.startsWith("voce:") }?.let { gruppo ->',
    '    notificationManager.activeNotifications',
    '        .filter { it.id != id && it.notification.group == gruppo }',
    '        .forEach { notificationManager.cancel(it.tag, it.id) }',
    '}',
    prima,
  ].join('\n        ');
  writeFileSync(file, testo.replace(prima, aggiunta));
}
