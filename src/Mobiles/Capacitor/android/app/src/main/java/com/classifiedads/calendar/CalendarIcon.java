package com.classifiedads.calendar;

import android.graphics.Canvas;
import android.graphics.ColorFilter;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.drawable.Drawable;

final class CalendarIcon extends Drawable {
    private final String name;
    private final int size;
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);

    CalendarIcon(String name, int color, int size) {
        this.name = name;
        this.size = size;
        paint.setColor(color);
        paint.setStrokeCap(Paint.Cap.ROUND);
        paint.setStyle(Paint.Style.STROKE);
        paint.setStrokeWidth(2);
    }

    @Override
    public void draw(Canvas canvas) {
        canvas.save();
        canvas.translate(getBounds().left, getBounds().top);
        canvas.scale(getBounds().width() / 24f, getBounds().height() / 24f);
        switch (name) {
            case "Compact":
                canvas.drawRoundRect(2, 8, 22, 16, 3, 3, paint);
                canvas.drawLine(9, 8, 9, 16, paint);
                canvas.drawLine(15, 8, 15, 16, paint);
                break;
            case "Stacked":
                canvas.drawRoundRect(3, 4, 21, 10, 3, 3, paint);
                canvas.drawRoundRect(3, 14, 21, 20, 3, 3, paint);
                break;
            case "Details":
                for (int top : new int[]{3, 13}) {
                    canvas.drawRoundRect(2, top, 22, top + 8, 2, 2, paint);
                    canvas.drawLine(6, top + 4, 14, top + 4, paint);
                }
                break;
            case "List":
                for (int y : new int[]{5, 12, 19}) {
                    canvas.drawCircle(4, y, 1, paint);
                    canvas.drawLine(9, y, 21, y, paint);
                }
                break;
            case "calendar":
                canvas.drawRoundRect(3, 5, 21, 21, 3, 3, paint);
                canvas.drawLine(3, 10, 21, 10, paint);
                canvas.drawLine(8, 3, 8, 7, paint);
                canvas.drawLine(16, 3, 16, 7, paint);
                canvas.drawLine(8, 15, 12, 15, paint);
                break;
            default:
                int direction = name.equals("next") ? 1 : -1;
                canvas.drawLine(12 - direction * 3, 6, 12 + direction * 3, 12, paint);
                canvas.drawLine(12 - direction * 3, 18, 12 + direction * 3, 12, paint);
        }
        canvas.restore();
    }

    @Override
    public int getIntrinsicWidth() {
        return size;
    }

    @Override
    public int getIntrinsicHeight() {
        return size;
    }

    @Override
    public void setAlpha(int alpha) {
        paint.setAlpha(alpha);
    }

    @Override
    public void setColorFilter(ColorFilter filter) {
        paint.setColorFilter(filter);
    }

    @Override
    public int getOpacity() {
        return PixelFormat.TRANSLUCENT;
    }
}
