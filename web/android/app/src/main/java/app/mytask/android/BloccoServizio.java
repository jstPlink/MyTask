package app.mytask.android;

import android.accessibilityservice.AccessibilityService;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.view.accessibility.AccessibilityEvent;
import android.view.inputmethod.InputMethodInfo;
import android.view.inputmethod.InputMethodManager;
import org.json.JSONObject;

/**
 * Servizio di accessibilità della modalità «Senza distrazioni». Sa solo quale app passa in primo piano (non legge il contenuto
 * dello schermo): se è una di quelle scelte e c'è da lavorare, apre MyTask sulla schermata di blocco. Finché un'app scelta
 * resta davanti la ricontrolla ogni pochi secondi, così il blocco scatta anche quando il tempo libero finisce mentre la si usa.
 */
public class BloccoServizio extends AccessibilityService {
    private static final long OGNI_MS = 5_000;

    private final Handler orologio = new Handler(Looper.getMainLooper());
    private final Runnable ricontrolla = this::controlla;
    /** L'app in primo piano, se è tra quelle da bloccare. */
    private String davanti;
    private long ultimo;

    @Override
    public void onAccessibilityEvent(AccessibilityEvent e) {
        if (e.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED || e.getPackageName() == null) return;
        String pacchetto = e.getPackageName().toString();
        // tastiera, tendina delle notifiche e finestre di sistema stanno sopra l'app: non vuol dire che la si è lasciata
        if (!cambiaApp(pacchetto)) return;
        orologio.removeCallbacks(ricontrolla);
        davanti = BloccoDati.app(this).contains(pacchetto) && !BloccoDati.sempreLibere(this).contains(pacchetto) ? pacchetto : null;
        if (davanti != null) controlla();
    }

    /** Vero se la finestra è di un'altra app vera (con un'icona) o della schermata Home. */
    private boolean cambiaApp(String pacchetto) {
        InputMethodManager tastiere = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
        if (tastiere != null) {
            for (InputMethodInfo t : tastiere.getEnabledInputMethodList()) if (t.getPackageName().equals(pacchetto)) return false;
        }
        PackageManager pm = getPackageManager();
        if (pm.getLaunchIntentForPackage(pacchetto) != null) return true;
        ResolveInfo home = pm.resolveActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), PackageManager.MATCH_DEFAULT_ONLY);
        return home != null && pacchetto.equals(home.activityInfo.packageName);
    }

    /** Blocca l'app davanti se c'è da lavorare; altrimenti riprova tra poco. */
    private void controlla() {
        orologio.removeCallbacks(ricontrolla);
        if (davanti == null || !BloccoDati.app(this).contains(davanti)) return;
        long adesso = System.currentTimeMillis();
        PowerManager energia = (PowerManager) getSystemService(Context.POWER_SERVICE);
        KeyguardManager blocco = (KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
        boolean inUso = energia.isInteractive() && !blocco.isKeyguardLocked();
        // un'app apre spesso più finestre di seguito: non si apre MyTask due volte
        if (inUso && adesso - ultimo >= 1500 && BloccoDati.controlla(this)) {
            ultimo = adesso;
            apriBlocco(davanti, adesso);
        }
        orologio.postDelayed(ricontrolla, OGNI_MS);
    }

    private void apriBlocco(String pacchetto, long adesso) {
        try {
            // l'app legge la richiesta dalla coda del widget appena torna in primo piano
            WidgetDati.accoda(this, new JSONObject().put("tipo", "blocco").put("app", pacchetto).put("ts", adesso));
        } catch (Exception ignorata) {
        }
        Intent apri = getPackageManager().getLaunchIntentForPackage(getPackageName());
        if (apri == null) return;
        apri.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        startActivity(apri);
    }

    @Override
    public void onInterrupt() { }

    @Override
    public void onDestroy() {
        orologio.removeCallbacks(ricontrolla);
        super.onDestroy();
    }
}
