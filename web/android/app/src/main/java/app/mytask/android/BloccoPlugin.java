package app.mytask.android;

import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.util.Base64;
import android.provider.Settings;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.text.Collator;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Plugin Capacitor «Blocco»: ponte tra la web app (web/src/lib/blocco.ts) e la modalità «Senza distrazioni». */
@CapacitorPlugin(name = "Blocco")
public class BloccoPlugin extends Plugin {

    /** Le note che possono bloccare (testo JSON). */
    @PluginMethod
    public void aggiorna(PluginCall call) {
        BloccoDati.salvaVoci(getContext(), call.getString("voci", "[]"));
        call.resolve();
    }

    @PluginMethod
    public void stato(PluginCall call) {
        JSObject out = new JSObject();
        JSArray app = new JSArray();
        for (String s : BloccoDati.app(getContext())) app.put(s);
        out.put("permesso", BloccoDati.permesso(getContext()));
        out.put("app", app);
        out.put("minuti", BloccoDati.minuti(getContext()));
        out.put("basi", BloccoDati.basi(getContext()));
        out.put("liberoFino", BloccoDati.libero(getContext()));
        call.resolve(out);
    }

    /** Le app del telefono che si possono bloccare (quelle con un'icona, tranne quelle sempre libere), per nome. */
    @PluginMethod
    public void apps(PluginCall call) {
        PackageManager pm = getContext().getPackageManager();
        Intent avvio = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        Set<String> escluse = BloccoDati.sempreLibere(getContext());
        Set<String> viste = new HashSet<>();
        List<String[]> elenco = new ArrayList<>();
        for (ResolveInfo r : pm.queryIntentActivities(avvio, 0)) {
            String id = r.activityInfo.packageName;
            if (escluse.contains(id) || !viste.add(id)) continue;
            elenco.add(new String[] { id, r.loadLabel(pm).toString() });
        }
        Collator ordine = Collator.getInstance();
        Collections.sort(elenco, (a, b) -> ordine.compare(a[1], b[1]));
        JSArray apps = new JSArray();
        for (String[] a : elenco) apps.put(new JSObject().put("id", a[0]).put("nome", a[1]).put("icona", icona(pm, a[0])));
        call.resolve(new JSObject().put("apps", apps));
    }

    /** L'icona dell'app come immagine PNG da 96 px (data URL); vuota se non si riesce a leggerla. */
    private static String icona(PackageManager pm, String pacchetto) {
        try {
            Drawable d = pm.getApplicationIcon(pacchetto);
            Bitmap b = Bitmap.createBitmap(96, 96, Bitmap.Config.ARGB_8888);
            d.setBounds(0, 0, 96, 96);
            d.draw(new Canvas(b));
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            b.compress(Bitmap.CompressFormat.PNG, 100, out);
            b.recycle();
            return "data:image/png;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
        } catch (Exception e) {
            return "";
        }
    }

    /** Salva le app scelte e/o i minuti richiesti. */
    @PluginMethod
    public void scegli(PluginCall call) {
        try {
            JSArray app = call.getArray("app");
            if (app != null) BloccoDati.prefs(getContext()).edit().putStringSet("app", new HashSet<>(app.<String>toList())).apply();
            Integer minuti = call.getInt("minuti");
            if (minuti != null) BloccoDati.prefs(getContext()).edit().putInt("minuti", minuti).apply();
            call.resolve();
        } catch (Exception e) {
            call.reject("Scelta non salvata", e);
        }
    }

    /** Libera le app per `minuti` e riapre quella che si voleva aprire. */
    @PluginMethod
    public void permetti(PluginCall call) {
        BloccoDati.liberaFino(getContext(), System.currentTimeMillis() + call.getInt("minuti", 10) * 60_000L);
        String apri = call.getString("apri");
        if (apri != null) {
            Intent i = getContext().getPackageManager().getLaunchIntentForPackage(apri);
            if (i != null) getContext().startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        }
        call.resolve();
    }

    /** Apre le impostazioni di accessibilità: il permesso lo attiva l'utente. */
    @PluginMethod
    public void apriPermesso(PluginCall call) {
        getContext().startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        call.resolve();
    }
}
