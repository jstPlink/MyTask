package app.mytask.android;

import android.app.Activity;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.provider.Settings;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Plugin Capacitor «Suoni»: scelta della suoneria di una routine e canale di notifica con quel suono (web/src/lib/suoni.ts). */
@CapacitorPlugin(name = "Suoni")
public class SuoniPlugin extends Plugin {

    /** Apre il selettore delle suonerie di sistema, con «Predefinita» e «Silenziosa». */
    @PluginMethod
    public void scegli(PluginCall call) {
        String uri = call.getString("uri");
        Uri attuale = uri == null ? Settings.System.DEFAULT_NOTIFICATION_URI : uri.isEmpty() ? null : Uri.parse(uri);
        Intent i = new Intent(RingtoneManager.ACTION_RINGTONE_PICKER)
            .putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, RingtoneManager.TYPE_NOTIFICATION | RingtoneManager.TYPE_ALARM)
            .putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, true)
            .putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, true)
            .putExtra(RingtoneManager.EXTRA_RINGTONE_DEFAULT_URI, Settings.System.DEFAULT_NOTIFICATION_URI)
            .putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI, attuale);
        startActivityForResult(call, i, "scelta");
    }

    @ActivityCallback
    private void scelta(PluginCall call, ActivityResult r) {
        if (call == null) return;
        JSObject out = new JSObject();
        if (r.getResultCode() != Activity.RESULT_OK || r.getData() == null) {
            call.resolve(out.put("annullato", true));
            return;
        }
        Uri u = r.getData().getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI);
        if (u == null) {
            out.put("uri", "").put("nome", "Silenziosa");
        } else if (u.equals(Settings.System.DEFAULT_NOTIFICATION_URI)) {
            out.put("predefinita", true);
        } else {
            Ringtone suono = RingtoneManager.getRingtone(getContext(), u);
            out.put("uri", u.toString()).put("nome", suono == null ? "Suoneria" : suono.getTitle(getContext()));
        }
        call.resolve(out);
    }

    /** Crea il canale di notifica con il suono chiesto (se esiste già resta com'è). */
    @PluginMethod
    public void canale(PluginCall call) {
        String uri = call.getString("uri", "");
        NotificationChannel c = new NotificationChannel(call.getString("id"), call.getString("nome", "Routine"), NotificationManager.IMPORTANCE_HIGH);
        AudioAttributes uso = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).build();
        c.setSound(uri.isEmpty() ? null : Uri.parse(uri), uri.isEmpty() ? null : uso);
        c.enableVibration(true);
        NotificationManager n = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        n.createNotificationChannel(c);
        call.resolve();
    }
}
