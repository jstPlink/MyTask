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
 * Disegni della riga del widget con lo stile Flat (come le righe dell'app): freccetta o pallino della posizione, pallino delle note e barra
 * verticale del tempo. Sono immagini disegnate a runtime perché i colori dipendono dal tema del widget e dalla quota di avanzamento.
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

    /** Targhetta di posizione: attività = freccetta 32 x 30 dp, curiosità = pallino; fondo appena colorato (16%), contorno 1 dp, numero nel colore. */
    /** Tracciati della lampadina col «?» (coordinate 24 x 24, come `LAMPADINA` in web/src/ui/kit.tsx). */
    private static final String[] LAMPADINA = {
        "M12 2.6a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.6h6c0-1.1.3-1.9 1-2.6A6 6 0 0 0 12 2.6z",
        "M9 15.7h6v2.4a1.4 1.4 0 0 1-1.4 1.4h-3.2A1.4 1.4 0 0 1 9 18.1z",
        "M10.8 21.4h2.4",
        "M10.3 7.5a1.8 1.8 0 0 1 3.5.6c0 1.2-1.8 1.4-1.8 2.7",
        "M12 13v.1",
    };

    static Bitmap targhetta(Context c, boolean curiosita, int colore, String numero) {
        float d = dp(c, 1);
        Bitmap b = Bitmap.createBitmap(Math.round(32 * d), Math.round(30 * d), Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        Path f = new Path();
        if (curiosita) {
            f.addOval(new RectF(1.5f * d, 1 * d, 30.5f * d, 29 * d), Path.Direction.CW);
        } else {
            f.moveTo(4.5f * d, 1.5f * d);
            f.lineTo(23.3f * d, 1.5f * d);
            f.lineTo(29.6f * d, 12.19f * d);
            f.quadTo(30.8f * d, 15 * d, 29.6f * d, 17.81f * d);
            f.lineTo(23.3f * d, 28.5f * d);
            f.lineTo(4.5f * d, 28.5f * d);
            f.quadTo(1.2f * d, 28.5f * d, 1.2f * d, 24.4f * d);
            f.lineTo(1.2f * d, 5.6f * d);
            f.quadTo(1.2f * d, 1.5f * d, 4.5f * d, 1.5f * d);
            f.close();
        }
        if (!curiosita) {
            cv.drawPath(f, p(Color.argb(0x29, Color.red(colore), Color.green(colore), Color.blue(colore)), Paint.Style.FILL, 0));
            cv.drawPath(f, p(colore, Paint.Style.STROKE, d));
        }
        Paint t = p(colore, Paint.Style.FILL, 0);
        t.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        t.setTextAlign(Paint.Align.CENTER);
        t.setTextSize(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, 15.5f, c.getResources().getDisplayMetrics()));
        if (curiosita) {
            // lampadina con il punto interrogativo nel bulbo (stessa icona dell'app) al posto del pallino, grande quanto lui
            float lato = 29 * d;
            Matrix m = new Matrix();
            m.setScale(lato / 24f, lato / 24f);
            m.postTranslate(16 * d - lato / 2, 15 * d - lato / 2);
            // contorno sottile (1 dp, come la targhetta di priorità), il «?» un filo più marcato
            Paint l = p(colore, Paint.Style.STROKE, d);
            Paint segno = p(colore, Paint.Style.STROKE, 1.6f * d);
            l.setStrokeCap(Paint.Cap.ROUND);
            l.setStrokeJoin(Paint.Join.ROUND);
            // bulbo riempito di un grigio più chiaro (20%), come nell'app
            Paint riemp = p(Color.argb(0x33, Color.red(colore), Color.green(colore), Color.blue(colore)), Paint.Style.FILL, 0);
            for (int k = 0; k < LAMPADINA.length; k++) {
                Path q = PathParser.createPathFromPathData(LAMPADINA[k]);
                q.transform(m);
                if (k <= 1) cv.drawPath(q, riemp); // bulbo e attacco a vite riempiti
                cv.drawPath(q, k >= 3 ? segno : l);
            }
            return b;
        }
        float y = 15 * d - (t.ascent() + t.descent()) / 2;
        cv.drawText(numero, 14 * d, y, t);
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

    /**
     * Targhetta del tempo trascorso 72 x 30 dp (stile «A2»): riquadro con il contorno nel colore del testo, diviso in due parti orizzontali.
     * Sopra lo spazio per il numero (lo scrive un TextView sopra l'immagine), sotto una fascia di 7 dp con il riempimento: la quota della
     * stima già usata; senza stima o oltre la stima è piena. Numero e barra hanno sempre lo stesso colore, anche in pausa.
     */
    static Bitmap targhettaTempo(Context c, int colore, int fondo, float quota, boolean piena) {
        float d = dp(c, 1);
        int w = Math.round(72 * d);
        int h = Math.round(30 * d);
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        RectF r = new RectF(0.5f * d, 0.5f * d, w - 0.5f * d, h - 0.5f * d);
        float raggio = 8 * d;
        Path forma = new Path();
        forma.addRoundRect(r, raggio, raggio, Path.Direction.CW);
        cv.save();
        cv.clipPath(forma);
        cv.drawRect(r, p(fondo, Paint.Style.FILL, 0));
        float alto = r.bottom - 7 * d;
        int pista = Color.argb(Math.round(255 * 0.16f), Color.red(colore), Color.green(colore), Color.blue(colore));
        cv.drawRect(r.left, alto, r.right, r.bottom, p(pista, Paint.Style.FILL, 0));
        float q = piena ? 1f : Math.max(0f, Math.min(1f, quota));
        cv.drawRect(r.left, alto, r.left + r.width() * q, r.bottom, p(colore, Paint.Style.FILL, 0));
        cv.drawLine(r.left, alto, r.right, alto, p(colore, Paint.Style.STROKE, d));
        cv.restore();
        cv.drawRoundRect(r, raggio, raggio, p(colore, Paint.Style.STROKE, d));
        return b;
    }

    /** Pulsante «+» della nota veloce, 70 dp: quadrato arrotondato con il fondo dato, il segno e il contorno (2 dp) nel colore primario. */
    static Bitmap piu(Context c, int colore, int fondo) {
        float d = dp(c, 1);
        int n = Math.round(70 * d);
        Bitmap b = Bitmap.createBitmap(n, n, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        RectF r = new RectF(d, d, n - d, n - d);
        float raggio = 22 * d;
        cv.drawRoundRect(r, raggio, raggio, p(fondo, Paint.Style.FILL, 0));
        cv.drawRoundRect(r, raggio, raggio, p(colore, Paint.Style.STROKE, 2 * d));
        Paint segno = p(colore, Paint.Style.STROKE, 3.6f * d);
        segno.setStrokeCap(Paint.Cap.ROUND);
        float m = n / 2f, l = 14 * d;
        cv.drawLine(m - l, m, m + l, m, segno);
        cv.drawLine(m, m - l, m, m + l, segno);
        return b;
    }
}
