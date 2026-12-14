package app.mytask.android;

import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.style.StrikethroughSpan;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Servizio che fornisce al ListView del widget le righe della lista di oggi (lette da WidgetDati): gli stessi gruppi della
 * pagina Priorità, ognuno con la sua intestazione, nell'ordine e nel numero scelti nell'app; la lista scorre. Ogni riga è quella dello stile Flat
 * dell'app (`riga_flat.xml`, disegni in RigaFlat): targhetta di posizione, titolo, note e scadenza sotto, a destra la stima
 * o il tempo lavorato. Il tocco apre l'app: gli stati si cambiano lì.
 */
public class WidgetService extends RemoteViewsService {

    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new Fabbrica(getApplicationContext(), intent.getBooleanExtra("scuro", false));
    }

    /** Costruisce le righe una alla volta; `s` = aspetto scuro (layout riga_scuro, drawable «_s», colori del tema scuro). */
    static class Fabbrica implements RemoteViewsFactory {
        private final Context c;
        private final boolean s;
        private JSONArray righe = new JSONArray();
        /** Le voci della lista: intestazioni di sezione (con «h») e righe, nell'ordine in cui compaiono. */
        private final List<JSONObject> voci = new ArrayList<>();

        Fabbrica(Context c, boolean scuro) {
            this.c = c;
            this.s = scuro;
        }

        @Override public void onCreate() { }
        @Override public void onDataSetChanged() {
            righe = WidgetDati.righe(c);
            voci.clear();
            // le righe arrivano già in ordine; a ogni cambio di gruppo si mette l'intestazione
            String gruppo = "";
            for (int i = 0; i < righe.length(); i++) {
                JSONObject o = righe.optJSONObject(i);
                if (o == null) continue;
                String g = o.optString("g", "c".equals(o.optString("k")) ? "Curiosità" : "Attività");
                if (!g.equals(gruppo)) {
                    gruppo = g;
                    try {
                        voci.add(new JSONObject().put("h", g));
                    } catch (Exception ignored) {
                    }
                }
                voci.add(o);
            }
        }

        @Override public void onDestroy() { }
        @Override public int getCount() { return voci.size(); }
        @Override public RemoteViews getLoadingView() { return null; }
        @Override public int getViewTypeCount() { return 2; }
        @Override public long getItemId(int i) { return i; }
        @Override public boolean hasStableIds() { return false; }

        /** Intestazione di sezione: nome e tempo necessario (somma delle stime). */
        private RemoteViews sezione(JSONObject o) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.riga_sezione);
            v.setTextViewText(R.id.sez_nome, o.optString("h"));
            v.setTextColor(R.id.sez_nome, cSec());
            v.setTextViewText(R.id.sez_tempo, ""); // nessuna stima del tempo totale: la compili una nota alla volta
            v.setTextColor(R.id.sez_tempo, colore("#2F7D5B", "#6FCF9B"));
            v.setOnClickFillInIntent(R.id.sez_riga, new Intent().putExtra("azione", "apri")); // anche l'intestazione apre l'app
            return v;
        }

        /** Colore #RRGGBB per il tema del widget (stessi colori dell'app web). */
        private int colore(String chiaro, String scuro) {
            return Color.parseColor(s ? scuro : chiaro);
        }

        /** Testo secondario e testo principale. */
        private int cSec() { return colore("#65656E", "#A5A5B0"); }
        private int cInk() { return colore("#404040", "#F3F3F6"); }

        /** Riga con lo stile Flat: targhetta, titolo, pallino delle note e scadenza, targhetta del tempo o stima in testo; niente casella. */
        private RemoteViews rigaFlat(JSONObject o) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.riga_flat);
            boolean fatto = o.optInt("f", 0) == 1;
            String tipo = o.optString("k");
            String id = o.optString("id");
            JSONObject lavoro = WidgetDati.lavoro(c);
            boolean inLavoro = lavoro != null && id.equals(lavoro.optString("id"));
            boolean inCorso = !fatto && (o.optInt("c", 0) == 1 || inLavoro);
            boolean inPausa = !fatto && !inCorso && o.optInt("z", 0) == 1;
            int ink = cInk();
            int sec = cSec();
            int rosso = Color.parseColor(s ? "#FF6B6B" : "#D32F2F");

            // targhetta di posizione
            int rank = o.optInt("r", 0);
            boolean curiosita = "c".equals(tipo);
            // routine, esperienze e svago non hanno posizione: un segno nella stessa targhetta
            String segno = "r".equals(tipo) ? "↻" : "e".equals(tipo) ? "▲" : "s".equals(tipo) ? "▶" : null;
            if (rank > 0 || curiosita || segno != null) {
                int col;
                String numero;
                if (curiosita || segno != null) {
                    col = ink; // nel colore del testo, come nell'app: solo le attività hanno il colore della priorità
                    numero = curiosita ? "?" : segno;
                } else {
                    col = WidgetDati.priorita(c, s, o.optInt("l", 1)); // colori della palette scelta nell'app (Morbido), o quelli di base
                    numero = String.valueOf(rank);
                }
                v.setViewVisibility(R.id.rank_img, View.VISIBLE);
                RigaFlat.immagine(v, R.id.rank_img, RigaFlat.targhetta(c, curiosita, col, Color.parseColor(s ? "#1D1F23" : "#FAFAFA"), numero));
            } else {
                v.setViewVisibility(R.id.rank_img, View.INVISIBLE);
            }

            SpannableString titolo = new SpannableString(o.optString("t", ""));
            if (fatto) titolo.setSpan(new StrikethroughSpan(), 0, titolo.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            v.setTextViewText(R.id.titolo, titolo);
            v.setTextColor(R.id.titolo, fatto ? sec : ink);

            // sotto il titolo: targhetta delle note, poi la targhetta della scadenza (rossa se in ritardo)
            boolean haNote = o.optInt("n", 0) == 1 && !fatto;
            String data = o.optString("d", ""); // per le routine è l'orario
            boolean haData = !data.isEmpty();
            v.setViewVisibility(R.id.bd, haNote || haData ? View.VISIBLE : View.GONE);
            v.setViewVisibility(R.id.nota_img, haNote ? View.VISIBLE : View.GONE);
            if (haNote) RigaFlat.immagine(v, R.id.nota_img, RigaFlat.targhettaNote(c, ink, RigaFlat.misto(ink, Color.parseColor(s ? "#151B18" : "#E0EBE3"), 0.14f), s));
            v.setViewVisibility(R.id.data, haData ? View.VISIBLE : View.GONE);
            v.setTextViewText(R.id.data, data);
            boolean inRitardo = o.optInt("dl", 0) == 1;
            v.setTextColor(R.id.data, inRitardo ? Color.parseColor(s ? "#151B18" : "#E0EBE3") : ink);
            v.setInt(R.id.data, "setBackgroundResource", inRitardo ? (s ? R.drawable.chip_flat_late_s : R.drawable.chip_flat_late_c) : (s ? R.drawable.chip_flat_s : R.drawable.chip_flat_c));

            // a destra: la targhetta del tempo che si riempie se la nota è cominciata, altrimenti solo la stima; sotto la riga un divisorio sottile
            long previsto = o.optLong("p", 0);
            boolean conTempo = inCorso || inPausa;
            if (conTempo) {
                long ms = o.optLong("w", 0);
                if (inLavoro && lavoro != null && "lavoro".equals(lavoro.optString("stato"))) ms = lavoro.optLong("base", ms) + Math.max(0, System.currentTimeMillis() - lavoro.optLong("ref", 0));
                v.setViewVisibility(R.id.tempo_box, View.VISIBLE);
                v.setTextViewText(R.id.tc, RigaFlat.tempoCompatto(ms / 60000));
                float quota = previsto > 0 ? ms / (previsto * 60000f) : 0f;
                int fondo = Color.parseColor(s ? "#1D1F23" : "#FAFAFA");
                v.setTextColor(R.id.tc, quota >= 1f ? fondo : ink); // raggiunta la stima la targhetta è piena: il numero si inverte
                RigaFlat.immagine(v, R.id.barra_img, RigaFlat.targhettaTempo(c, ink, fondo, quota, s));
                v.setViewVisibility(R.id.su, View.GONE);
            } else if (previsto > 0 && !fatto) {
                v.setViewVisibility(R.id.tempo_box, View.GONE);
                v.setViewVisibility(R.id.su, View.VISIBLE);
                v.setTextViewText(R.id.su, RigaFlat.tempoCompatto(previsto));
                v.setTextColor(R.id.su, Color.parseColor(s ? "#939396" : "#8A8A88")); // stima: solo testo chiaro, senza contorno
            } else {
                v.setViewVisibility(R.id.tempo_box, View.GONE);
                v.setViewVisibility(R.id.su, View.GONE);
            }
            v.setInt(R.id.divisore, "setBackgroundColor", Color.argb(0x80, Color.red(ink), Color.green(ink), Color.blue(ink))); // divisorio più marcato (circa 50% del colore del testo)

            // il tocco apre l'app (lo stato si cambia nell'app)
            v.setOnClickFillInIntent(R.id.riga, new Intent().putExtra("azione", "apri"));
            return v;
        }

        @Override
        public RemoteViews getViewAt(int pos) {
            JSONObject o = pos < voci.size() ? voci.get(pos) : null;
            if (o == null) return new RemoteViews(c.getPackageName(), R.layout.riga_flat);
            if (o.has("h")) return sezione(o);
            return rigaFlat(o);
        }
    }
}
