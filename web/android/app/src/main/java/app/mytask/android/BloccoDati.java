package app.mytask.android;

import android.content.Context;
import android.content.SharedPreferences;
import android.provider.Settings;
import android.telecom.TelecomManager;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Dati e regole della modalità «Senza distrazioni». L'app scrive le note che possono bloccare (BloccoPlugin), l'utente sceglie le app
 * e i minuti; qui si decide, quando si apre un'app, se è bloccata.
 *
 * Una routine blocca nel suo intervallo di tempo, nei suoi giorni, finché non è spuntata. Per le attività le app sono libere se nessuna nota è arrivata al suo giorno, o fino a `libero` (un'ora dopo aver lavorato i minuti richiesti
 * sulla nota in cima, 10 minuti dopo «Non adesso»). Il lavoro si conta da `basi[id]`, il tempo che la nota aveva quando ha
 * cominciato a bloccare o all'ultimo sblocco.
 */
final class BloccoDati {
    private static final String PREFS = "mytask_blocco";
    private static final long LIBERO_DOPO_LAVORO_MS = 60 * 60_000L;

    private BloccoDati() {}

    static SharedPreferences prefs(Context c) {
        return c.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static JSONArray voci(Context c) {
        try { return new JSONArray(prefs(c).getString("voci", "[]")); } catch (Exception e) { return new JSONArray(); }
    }

    static JSONObject basi(Context c) {
        try { return new JSONObject(prefs(c).getString("basi", "{}")); } catch (Exception e) { return new JSONObject(); }
    }

    static Set<String> app(Context c) {
        return new HashSet<>(prefs(c).getStringSet("app", new HashSet<>()));
    }

    static int minuti(Context c) { return prefs(c).getInt("minuti", 10); }

    static long libero(Context c) { return prefs(c).getLong("libero", 0); }

    static void liberaFino(Context c, long quando) { prefs(c).edit().putLong("libero", quando).apply(); }

    /** Nuove voci dall'app: chi compare per la prima volta si conta da adesso. */
    static synchronized void salvaVoci(Context c, String testo) {
        prefs(c).edit().putString("voci", testo).apply();
        JSONArray voci = voci(c);
        JSONObject vecchie = basi(c);
        JSONObject basi = new JSONObject();
        for (int i = 0; i < voci.length(); i++) {
            JSONObject v = voci.optJSONObject(i);
            if (v == null) continue;
            String id = v.optString("id");
            try { basi.put(id, vecchie.has(id) ? vecchie.optLong(id) : lavorato(v)); } catch (Exception ignorata) { }
        }
        prefs(c).edit().putString("basi", basi.toString()).apply();
        controlla(c); // se i minuti sono stati fatti, l'ora libera parte adesso
    }

    private static long lavorato(JSONObject v) {
        long ref = v.optLong("ref", 0);
        return v.optLong("fatto", 0) + (ref > 0 ? Math.max(0, System.currentTimeMillis() - ref) : 0);
    }

    /** Vero se adesso le app scelte vanno bloccate; concede l'ora libera quando i minuti richiesti sono stati lavorati. */
    static synchronized boolean controlla(Context c) {
        long adesso = System.currentTimeMillis();
        String oggi = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(adesso));
        JSONArray voci = voci(c);
        // le routine nel loro intervallo: solo «Non adesso» le rimanda
        for (int i = 0; i < voci.length(); i++) {
            JSONObject v = voci.optJSONObject(i);
            if (v != null && v.has("dalle") && routineAdesso(v, adesso)) return adesso >= libero(c);
        }
        JSONObject prima = null;
        for (int i = 0; i < voci.length() && prima == null; i++) {
            JSONObject v = voci.optJSONObject(i);
            if (v != null && !v.has("dalle") && v.optString("dal").compareTo(oggi) <= 0) prima = v;
        }
        if (prima == null) return false;
        JSONObject basi = basi(c);
        String id = prima.optString("id");
        long fatto = lavorato(prima);
        if (fatto - basi.optLong(id, fatto) >= minuti(c) * 60_000L) {
            try { basi.put(id, fatto); } catch (Exception ignorata) { }
            prefs(c).edit().putString("basi", basi.toString()).putLong("liberoLavoro", adesso + LIBERO_DOPO_LAVORO_MS).apply();
            return false;
        }
        return adesso >= Math.max(libero(c), prefs(c).getLong("liberoLavoro", 0));
    }

    /** Come `bloccaOra` in shared/routine.ts. */
    private static boolean routineAdesso(JSONObject v, long adesso) {
        Calendar ora = Calendar.getInstance();
        ora.setTimeInMillis(adesso);
        SimpleDateFormat giornoIso = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        String oggi = giornoIso.format(ora.getTime());
        String t = String.format(Locale.US, "%02d:%02d", ora.get(Calendar.HOUR_OF_DAY), ora.get(Calendar.MINUTE));
        String dalle = v.optString("dalle"), alle = v.optString("alle");
        boolean oltre = alle.compareTo(dalle) <= 0;
        boolean prima = t.compareTo(dalle) < 0, dopo = t.compareTo(alle) >= 0;
        if (oltre ? prima && dopo : prima || dopo) return false;
        if (oltre && !dopo) ora.add(Calendar.DAY_OF_MONTH, -1);
        String giorno = giornoIso.format(ora.getTime());
        JSONArray giorni = v.optJSONArray("giorni");
        if (giorni != null && giorni.length() > 0) {
            int settimana = (ora.get(Calendar.DAY_OF_WEEK) + 5) % 7; // 0 = lunedì
            boolean utile = false;
            for (int i = 0; i < giorni.length(); i++) utile |= giorni.optInt(i) == settimana;
            if (!utile) return false;
        }
        JSONArray fatte = v.optJSONArray("fatte");
        if (fatte != null) for (int i = 0; i < fatte.length(); i++) {
            String f = fatte.optString(i);
            if (f.equals(giorno) || f.equals(oggi)) return false;
        }
        return true;
    }

    /** App che non si bloccano mai, anche se scelte: MyTask, impostazioni, telefono, messaggi. */
    static Set<String> sempreLibere(Context c) {
        Set<String> s = new HashSet<>();
        s.add(c.getPackageName());
        s.add("com.android.settings");
        s.add("com.android.systemui");
        try {
            TelecomManager t = (TelecomManager) c.getSystemService(Context.TELECOM_SERVICE);
            if (t != null && t.getDefaultDialerPackage() != null) s.add(t.getDefaultDialerPackage());
            String sms = android.provider.Telephony.Sms.getDefaultSmsPackage(c);
            if (sms != null) s.add(sms);
        } catch (Exception ignorata) {
        }
        return s;
    }

    /** Vero se il servizio di blocco è attivato nelle impostazioni di accessibilità. */
    static boolean permesso(Context c) {
        String attivi = Settings.Secure.getString(c.getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        return attivi != null && attivi.contains(c.getPackageName() + "/");
    }
}
