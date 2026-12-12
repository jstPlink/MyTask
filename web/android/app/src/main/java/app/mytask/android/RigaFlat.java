package app.mytask.android;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.graphics.drawable.Icon;
import android.util.TypedValue;
import android.widget.RemoteViews;
import androidx.core.graphics.PathParser;

/**
 * Disegni della riga del widget con lo stile Flat (come le righe dell'app): freccetta o pallino della posizione, pallino delle note e targhetta
 * del tempo. Sono immagini disegnate a runtime perché i colori dipendono dal tema del widget e dalla quota di avanzamento.
 */
final class RigaFlat {
    private RigaFlat() {}

    /**
     * Mette un disegno in un'ImageView del widget come Icon e non con setImageViewBitmap: da Android 15 il sistema copia le righe della
     * lista dentro il widget e le immagini passate come bitmap finiscono in un archivio numerato comune, che dopo un ridisegno non torna
     * più (il «+» o la freccetta comparivano nei posti sbagliati). L'Icon viaggia con la sua vista.
     */
    static void immagine(RemoteViews v, int id, Bitmap b) {
        v.setImageViewIcon(id, Icon.createWithBitmap(b));
    }

    private static float dp(Context c, float v) { return TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, c.getResources().getDisplayMetrics()); }

    private static Paint p(int colore, Paint.Style stile, float spessore) {
        Paint x = new Paint(Paint.ANTI_ALIAS_FLAG);
        x.setColor(colore);
        x.setStyle(stile);
        x.setStrokeWidth(spessore);
        x.setStrokeJoin(Paint.Join.ROUND);
        x.setStrokeCap(Paint.Cap.ROUND);
        return x;
    }

    /** Tempo lavorato in minuti pieni: «24 min», «1 h 05 min». */
    static String tempoBreve(long minuti) {
        long m = Math.max(0, minuti);
        long h = m / 60;
        long r = m % 60;
        return h > 0 ? h + " h" + (r > 0 ? String.format(" %02d min", r) : "") : m + " min";
    }

    /** Tempo nella targhetta di dimensione fissa, sempre con l'unità più grande e senza tetto: «59 min», «9 h 59», «24 h», «47 h 30»; da due giorni «2 g 4», «10 g». */
    static String tempoCompatto(long minuti) {
        long m = Math.max(0, minuti);
        if (m < 60) return m + " min";
        long h = m / 60;
        if (h < 48) return m % 60 != 0 ? h + " h " + String.format("%02d", m % 60) : h + " h";
        long g = h / 24;
        return h % 24 != 0 ? g + " g " + (h % 24) : g + " g";
    }

    /** Stima in minuti: «30 min», «2 h», «1 h 30 min». */
    static String stimaBreve(long minuti) {
        long h = minuti / 60;
        long r = minuti % 60;
        return h > 0 ? h + " h" + (r > 0 ? " " + r + " min" : "") : minuti + " min";
    }

    /** Targhetta a punta, lampadina e «?» (coordinate 24 x 24, come le icone in web/src/ui/Icone.tsx). */
    private static final String PUNTA = "M5 2h10l6 7.5c1.1 1.5 1.1 3.5 0 5L15 22H5a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3z";
    private static final String BULBO = "M12 1.8a7.8 7.8 0 0 1 7.8 7.8c0 3.2-2.1 4.9-3.3 6.8-.8 1.2-.8 2.5-1.1 3.7-.4 1.4-1.7 2.1-3.4 2.1s-3-.7-3.4-2.1c-.3-1.2-.3-2.5-1.1-3.7-1.2-1.9-3.3-3.6-3.3-6.8A7.8 7.8 0 0 1 12 1.8z";
    private static final String DOMANDA = "M9.6 8.2a2.5 2.5 0 0 1 4.8.8c0 1.7-2.4 1.9-2.4 3.5";

    /**
     * Targhetta di posizione 32 x 30 dp, come nell'app: forma piena nel colore `colore` con l'ombra sfumata verso il basso. Per le
     * attività è la targhetta a punta con dentro il numero, per le curiosità la lampadina col «?»; numero e «?» sono nel colore del fondo.
     */
    static Bitmap targhetta(Context c, boolean curiosita, int colore, int fondo, String numero) {
        float d = dp(c, 1);
        Bitmap b = Bitmap.createBitmap(Math.round(32 * d), Math.round(30 * d), Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        float u = 28 * d / 24f; // un'unità del disegno
        Matrix m = new Matrix();
        m.setScale(u, u);
        m.postTranslate(2 * d, 0);
        Path forma = PathParser.createPathFromPathData(curiosita ? BULBO : PUNTA);
        forma.transform(m);
        Paint pieno = p(colore, Paint.Style.FILL, 0);
        pieno.setShadowLayer(3 * d, 0, 2 * d, Color.argb(0x52, 0, 0, 0));
        cv.drawPath(forma, pieno);
        cv.concat(m); // da qui in poi si disegna nelle coordinate 24 x 24
        if (curiosita) {
            cv.drawPath(PathParser.createPathFromPathData(DOMANDA), p(fondo, Paint.Style.STROKE, 2.4f));
            cv.drawCircle(12, 16, 1.4f, p(fondo, Paint.Style.FILL, 0));
            return b;
        }
        Paint t = p(fondo, Paint.Style.FILL, 0);
        t.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        t.setTextAlign(Paint.Align.CENTER);
        t.setTextSize(numero.length() > 2 ? 8f : numero.length() > 1 ? 9.8f : 12f);
        cv.drawText(numero, 11, 12.3f - (t.ascent() + t.descent()) / 2, t);
        return b;
    }

    /** Targhetta delle note 22 x 18 dp (angoli 6 dp, contorno 1 dp) con le tre righe: contorno e righe nel colore del testo, fondo nel colore della superficie. */
    static Bitmap targhettaNote(Context c, int ink, int fondo) {
        float d = dp(c, 1);
        int w = Math.round(22 * d);
        int h = Math.round(18 * d);
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        RectF r = new RectF(0.5f * d, 0.5f * d, w - 0.5f * d, h - 0.5f * d);
        cv.drawRoundRect(r, 6 * d, 6 * d, p(fondo, Paint.Style.FILL, 0));
        cv.drawRoundRect(r, 6 * d, 6 * d, p(ink, Paint.Style.STROKE, 1f * d));
        Paint l = p(ink, Paint.Style.STROKE, 1.2f * d);
        float x0 = w / 2f - 4 * d;
        cv.drawLine(x0, h / 2f - 3 * d, x0 + 8 * d, h / 2f - 3 * d, l);
        cv.drawLine(x0, h / 2f, x0 + 8 * d, h / 2f, l);
        cv.drawLine(x0, h / 2f + 3 * d, x0 + 5.5f * d, h / 2f + 3 * d, l);
        return b;
    }

    /** Il colore `sopra` steso su `sotto` con la quota `q` (0-1), come `color-mix` nell'app. */
    static int misto(int sopra, int sotto, float q) {
        return Color.rgb(
                Math.round(Color.red(sopra) * q + Color.red(sotto) * (1 - q)),
                Math.round(Color.green(sopra) * q + Color.green(sotto) * (1 - q)),
                Math.round(Color.blue(sopra) * q + Color.blue(sotto) * (1 - q)));
    }

    /**
     * Targhetta del tempo di una nota cominciata, come nell'app: 72 x 34 dp (la targhetta è 68 x 30, il resto è l'ombra), piena e senza
     * contorno. Si riempie da sinistra con la quota della stima usata (riempimento leggero: il numero, scritto da un TextView sopra
     * l'immagine, si legge sempre); raggiunta la stima è tutta del colore del testo. Senza stima (`quota` 0) resta vuota.
     */
    static Bitmap targhettaTempo(Context c, int ink, int fondo, float quota, boolean scuro) {
        float d = dp(c, 1);
        int w = Math.round(72 * d);
        int h = Math.round(34 * d);
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        RectF r = new RectF(2 * d, d, w - 2 * d, 31 * d);
        float raggio = 8 * d;
        boolean limite = quota >= 1f;
        int base = limite ? ink : misto(ink, fondo, 0.14f);
        Paint sfondo = p(base, Paint.Style.FILL, 0);
        sfondo.setShadowLayer(2.5f * d, 0, 1.5f * d, Color.argb(scuro ? 0xB0 : 0x48, 0, 0, 0));
        cv.drawRoundRect(r, raggio, raggio, sfondo);
        if (!limite && quota > 0f) {
            Path forma = new Path();
            forma.addRoundRect(r, raggio, raggio, Path.Direction.CW);
            cv.save();
            cv.clipPath(forma);
            cv.drawRect(r.left, r.top, r.left + r.width() * quota, r.bottom, p(misto(ink, base, scuro ? 0.21f : 0.26f), Paint.Style.FILL, 0));
            cv.restore();
        }
        return b;
    }

    /** Pulsante «+» della nota veloce, 70 dp: quadrato arrotondato pieno nel colore `fondo`, senza contorno, con la croce nel colore `croce`. */
    static Bitmap piu(Context c, int fondo, int croce) {
        float d = dp(c, 1);
        int n = Math.round(70 * d);
        Bitmap b = Bitmap.createBitmap(n, n, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        RectF r = new RectF(d, d, n - d, n - d);
        float raggio = 22 * d;
        cv.drawRoundRect(r, raggio, raggio, p(fondo, Paint.Style.FILL, 0));
        Paint segno = p(croce, Paint.Style.STROKE, 3.6f * d);
        segno.setStrokeCap(Paint.Cap.ROUND);
        float m = n / 2f, l = 14 * d;
        cv.drawLine(m - l, m, m + l, m, segno);
        cv.drawLine(m, m - l, m, m + l, segno);
        return b;
    }
}
