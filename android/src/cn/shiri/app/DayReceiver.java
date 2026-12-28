package cn.shiri.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.service.notification.StatusBarNotification;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public final class DayReceiver extends BroadcastReceiver {
    static final String CHANNEL = "reminders";
    private static final int REMINDER_ID = 1;
    private static final String SHOWN_DAY = "cn.shiri.app.shownDay";

    @Override public void onReceive(Context context, Intent intent) {
        refresh(context);
    }

    static List<DayEvent> read(Context context) {
        return DayData.get(context).events;
    }

    static List<DayEvent> eventsFrom(JSONArray rows) {
        List<DayEvent> result = new ArrayList<>();
        for (int i = 0; rows != null && i < rows.length(); i++) {
            JSONObject row = rows.optJSONObject(i);
            if (row == null || row.optBoolean("archived")) continue;
            try {
                String repeat = row.optString("repeat", "none");
                String[] lunar = null;
                if ("year".equals(repeat) && (row.optBoolean("lunar") || row.has("rule"))) {
                    JSONArray dates = row.getJSONArray("lunarDates");
                    lunar = new String[dates.length()];
                    for (int j = 0; j < lunar.length; j++) lunar[j] = dates.getString(j);
                }
                JSONArray extra = row.optJSONArray("extraLeads");
                int[] offsets = new int[extra == null ? 0 : Math.min(6, extra.length())];
                for (int j = 0; j < offsets.length; j++) offsets[j] = extra.getInt(j);
                JSONObject subscription = row.optJSONObject("subscription");
                result.add(new DayEvent(row.getString("id"), row.getString("title"),
                        LocalDate.parse(row.getString("date")), repeat, lunar,
                        row.optBoolean("pinned"), row.optInt("lead", -1),
                        LocalTime.parse(row.optString("time", "09:00")),
                        row.optString("scene", "sea"), row.optString("photo", ""), row.optString("festivalSet", "cn"),
                        row.optString("alias", ""), row.optString("shortEn", ""), offsets,
                        row.has("onceOn") ? LocalDate.parse(row.getString("onceOn")) : null,
                        subscription == null ? 0 : subscription.optInt("index",0),
                        subscription != null && !subscription.getBoolean("auto")));
            } catch (JSONException | DateTimeException invalid) {
                // One invalid record should not suppress other reminders.
            }
        }
        return result;
    }

    static NotificationChannel ensureChannel(Context context) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        NotificationChannel channel = new NotificationChannel(
                CHANNEL, AppText.get(context).text(R.string.reminders), NotificationManager.IMPORTANCE_DEFAULT);
        // Android preserves the user's badge and importance choices on an existing channel.
        channel.setShowBadge(true);
        manager.createNotificationChannel(channel);
        return manager.getNotificationChannel(CHANNEL);
    }

    // A sent token prevents replay, including after a swipe. Only notifications
    // still posted by this app can contribute to the launcher's badge.
    private static void removeStale(NotificationManager manager, List<DayEvent> events,
                                    SharedPreferences state, LocalDate today, ZoneId zone) {
        StatusBarNotification[] active = manager.getActiveNotifications();
        if (active.length == 0) return;
        Map<String,DayEvent> byId = new HashMap<>();
        for (DayEvent e : events) byId.put(e.id, e);
        for (StatusBarNotification item : active) {
            Notification notification = item.getNotification();
            String tag = item.getTag();
            if (item.getId() != REMINDER_ID || tag == null || !CHANNEL.equals(notification.getChannelId())
                    || (notification.flags & Notification.FLAG_GROUP_SUMMARY) != 0) continue;
            DayEvent e = byId.get(tag);
            // Relative labels belong to the local day at posting, even after a time-zone change.
            LocalDate shownDay = notification.extras.containsKey(SHOWN_DAY)
                    ? LocalDate.ofEpochDay(notification.extras.getLong(SHOWN_DAY))
                    : Instant.ofEpochMilli(item.getPostTime()).atZone(zone).toLocalDate();
            if (e == null || !e.matchesNotification(state.getString("sent:" + tag, ""),
                    notification.extras.getCharSequence(Notification.EXTRA_TITLE), shownDay, today, zone)) {
                manager.cancel(tag, REMINDER_ID);
            }
        }
    }

    public static synchronized void refresh(Context context) {
        ZonedDateTime clock = ZonedDateTime.now();
        ZoneId zone = clock.getZone();
        LocalDate today = clock.toLocalDate();
        long now = clock.toInstant().toEpochMilli();
        long tomorrow = today.plusDays(1).atStartOfDay(zone).toInstant().toEpochMilli();
        List<DayEvent> events = read(context);
        NotificationManager notifications = context.getSystemService(NotificationManager.class);
        NotificationChannel channel = ensureChannel(context);
        boolean enabled = notifications.areNotificationsEnabled() && channel != null
                && channel.getImportance() != NotificationManager.IMPORTANCE_NONE;

        SharedPreferences state = context.getSharedPreferences("day_alerts", 0);
        // Check even on title-only edits, before replacing any notification for the same ID.
        removeStale(notifications, events, state, today, zone);
        Map<String,?> previous = state.getAll();
        Map<String,String> pending = new HashMap<>();
        long first = Long.MAX_VALUE;
        for (DayEvent e : events) {
            if (e.leads.length == 0) continue;
            String sentKey = "sent:" + e.id;
            String nextKey = "next:" + e.id;
            String waitingKey = "waiting:" + e.id;
            String sent = state.getString(sentKey, "");
            DayEvent.Alert due = e.due(state.getString(nextKey, ""), today, now, zone);
            if (due == null) due = e.due(state.getString(waitingKey, ""), today, now, zone);
            if (due != null && !due.token.equals(sent)) {
                if (enabled) {
                    show(context, notifications, e, today, due.target, tomorrow - now);
                    sent = due.token;
                } else {
                    // Recheck on resume, without blocking the next scheduled reminder.
                    pending.put(waitingKey, due.token);
                }
            }
            if (!sent.isEmpty()) pending.put(sentKey, sent);
            DayEvent.Schedule next = e.upcoming(today, now, zone, sent);
            if (next.first != Long.MAX_VALUE) {
                pending.put(nextKey, next.tokens.toString());
                first = Math.min(first, next.first);
            }
        }
        // Skip only the redundant preference write. Alarms can have been lost
        // on reboot even when every pending reminder token is unchanged.
        if (!previous.equals(pending)) {
            SharedPreferences.Editor update = state.edit().clear();
            pending.forEach(update::putString);
            update.apply();
        }

        // Use a single wake-up for all reminders. Widget rollover never wakes a sleeping phone.
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        Intent intent = new Intent(context, DayReceiver.class);
        PendingIntent reminder = PendingIntent.getBroadcast(context, 1, intent, PendingIntent.FLAG_IMMUTABLE);
        if (first == Long.MAX_VALUE) alarms.cancel(reminder);
        else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, first, reminder);

        PendingIntent midnight = PendingIntent.getBroadcast(context, 2, intent, PendingIntent.FLAG_IMMUTABLE);
        if (!DayWidget.render(context, events, today)) alarms.cancel(midnight);
        else if (DayWidget.huaweiMode(context) == 1) {
            // Narrow the rollover window without waking the phone or requesting exact-alarm access.
            alarms.setWindow(AlarmManager.RTC, tomorrow, 10 * 60_000L, midnight);
        } else alarms.set(AlarmManager.RTC, tomorrow, midnight);
    }

    static PendingIntent open(Context context, String id) {
        Intent intent = new Intent(context, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (id != null) {
            intent.putExtra("eventId", id);
            intent.setData(Uri.fromParts("shiri", id, null));
        }
        return PendingIntent.getActivity(context, 0, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void show(Context context, NotificationManager manager, DayEvent event,
                             LocalDate today, LocalDate day, long timeout) {
        long days = ChronoUnit.DAYS.between(today, day);
        AppText strings = AppText.get(context);
        String when = days == 0 ? strings.text(R.string.today_alert) : strings.relative(days);
        String text = when + "  ·  " + strings.date(day,false);
        Notification alert = notification(context, event.id, event.title, text, timeout);
        alert.extras.putLong(SHOWN_DAY, today.toEpochDay());
        manager.notify(event.id, REMINDER_ID, alert);
    }

    static void testNotification(Context context, String title, String text) {
        ensureChannel(context);
        context.getSystemService(NotificationManager.class).notify(
                "badge-test", 2, notification(context, null, title, text, 90_000L));
    }

    private static Notification notification(Context context, String eventId, String title,
                                             String text, long timeout) {
        return new Notification.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.ic_notification)
                .setColor(0xff3069e6)
                .setContentTitle(title)
                .setContentText(text)
                .setNumber(1)
                .setCategory(Notification.CATEGORY_REMINDER)
                .setVisibility(Notification.VISIBILITY_PRIVATE)
                .setContentIntent(open(context, eventId))
                .setTimeoutAfter(timeout)
                .setAutoCancel(true)
                .build();
    }
}
