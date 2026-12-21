package cn.shiri.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.util.TypedValue;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import org.json.JSONArray;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.Comparator;

/** One stationary background and text-only rows, irrespective of the number of entries. */
public final class HistoryRows extends RemoteViewsService {
    static final class Feed {
        final JSONArray rows;
        final Integer[] order;
        final LocalDate day;
        final int ink, digits, alpha;
        final float pad, top, header, font, year, gap;

        Feed(Context c, LocalDate day, WidgetStyle style, int w, int h) {
            this.day = day;
            rows = HistoryWidget.entries(c,day);
            // The small card features the first source item. Match the calendar's stable
            // ordering on the wide card while preserving the source index for the tap.
            order = new Integer[rows.length()];
            for (int i=0;i<order.length;i++) order[i]=i;
            Arrays.sort(order,Comparator.comparingInt(i -> rows.optJSONArray(i).optInt(0)));
            ink = style.historyColor("ink",style.ink);
            digits = style.historyColor("digits",style.digits);
            alpha = style.alpha;
            top = Math.min(16,h*.09f);
            pad = Math.max(Math.min(21,w*.055f),WidgetArt.safeSide((int)Math.ceil(WidgetArt.cardRadius(c,w,h)),(int)top));
            header = Math.min(h*.19f,34);
            font = Math.min(14,Math.min(w/24f,h/12f))*style.scale;
            year = Math.min((w-2*pad)/13.5f, 16*style.scale);
            gap = Math.min(h*.026f,5);
        }

        RemoteViews row(Context c,int i) {
            if (i < 0 || i >= order.length) return null;
            JSONArray item = rows.optJSONArray(order[i]);
            if (item == null) return null;
            RemoteViews row = new RemoteViews(c.getPackageName(),R.layout.widget_history_row);
            int px = Math.round(gap*c.getResources().getDisplayMetrics().density);
            row.setViewPadding(R.id.history_row,0,px,0,px);
            row.setTextViewText(R.id.history_year,WidgetArt.legible(c,item.optString(0),digits,alpha));
            row.setTextViewTextSize(R.id.history_year,TypedValue.COMPLEX_UNIT_DIP,year);
            row.setTextColor(R.id.history_year,digits);
            row.setTextViewText(R.id.history_body,WidgetArt.legible(c,item.optString(1),ink,alpha));
            row.setTextViewTextSize(R.id.history_body,TypedValue.COMPLEX_UNIT_DIP,font);
            row.setTextColor(R.id.history_body,ink);
            row.setOnClickFillInIntent(R.id.history_row,new Intent().putExtra("historyIndex",order[i])
                    .putExtra("historyDate",day.toString()));
            return row;
        }

        void bind(Context c,RemoteViews view,int id,int w,int h) {
            float density = c.getResources().getDisplayMetrics().density;
            int side = Math.round(pad*density);
            view.setViewPadding(R.id.history_window,side,Math.round((top+header)*density),side,Math.round(top*density));
            Intent open = new Intent(c,MainActivity.class).putExtra("eventId","history")
                    .setData(Uri.parse("shiri://history/"+id))
                    .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= 31) flags |= PendingIntent.FLAG_MUTABLE;
            view.setPendingIntentTemplate(R.id.history_feed,PendingIntent.getActivity(c,id,open,flags));
            if (Build.VERSION.SDK_INT >= 31) {
                RemoteViews.RemoteCollectionItems.Builder list = new RemoteViews.RemoteCollectionItems.Builder().setViewTypeCount(1);
                for(int i=0;i<rows.length();i++) list.addItem(i,row(c,i));
                view.setRemoteAdapter(R.id.history_feed,list.build());
            } else {
                Intent service = new Intent(c,HistoryRows.class).setData(Uri.parse("shiri://history/"+id+"/"+day+"/"+w+"/"+h))
                        .putExtra("id",id).putExtra("w",w).putExtra("h",h);
                view.setRemoteAdapter(R.id.history_feed,service);
            }
        }
    }

    @Override public RemoteViewsFactory onGetViewFactory(Intent intent) {
        Context c = getApplicationContext();
        return new RemoteViewsFactory() {
            private Feed feed;
            @Override public void onCreate() {}
            @Override public void onDataSetChanged() {
                feed = new Feed(c,LocalDate.now(),HistoryWidget.style(c,WidgetStyle.raw(c,intent.getIntExtra("id",0))),
                        intent.getIntExtra("w",280),intent.getIntExtra("h",130));
            }
            @Override public int getCount() { return feed==null ? 0 : feed.rows.length(); }
            @Override public RemoteViews getViewAt(int i) { return feed==null ? null : feed.row(c,i); }
            @Override public RemoteViews getLoadingView() { return null; }
            @Override public int getViewTypeCount() { return 1; }
            @Override public long getItemId(int i) { return i; }
            @Override public boolean hasStableIds() { return false; }
            @Override public void onDestroy() { feed=null; }
        };
    }
}
