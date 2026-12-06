package app.footballarena.mobile

import android.animation.ValueAnimator
import android.app.Dialog
import android.content.Context
import android.content.res.Configuration
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorFilter
import android.graphics.Paint
import android.graphics.PixelFormat
import android.graphics.Rect
import android.graphics.drawable.Drawable
import android.os.SystemClock
import android.view.InputDevice
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.Window
import android.webkit.WebView
import android.view.animation.DecelerateInterpolator
import android.widget.EditText
import android.widget.HorizontalScrollView
import android.widget.SeekBar
import android.widget.ScrollView

internal fun isAndroidTv(context: Context): Boolean =
    context.packageManager.hasSystemFeature("android.software.leanback") ||
    context.packageManager.hasSystemFeature("android.software.leanback_only") ||
    (context.resources.configuration.uiMode and Configuration.UI_MODE_TYPE_MASK) ==
        Configuration.UI_MODE_TYPE_TELEVISION

/** A window-level D-pad pointer. Drawing it in the overlay leaves touch hit testing intact. */
internal class TvCursor(private val window: Window) {
    private val decor = window.decorView
    private val density = decor.resources.displayMetrics.density
    private val radius = (8 * density).toInt().coerceAtLeast(3)
    private var x = -1f
    private var y = -1f
    private var selectDown = false
    private var animation: ValueAnimator? = null
    private var targetX = -1f
    private var targetY = -1f
    private val hideMarker = Runnable { marker.setVisible(false, false) }
    private val marker = object : Drawable() {
        private val ink = Paint(Paint.ANTI_ALIAS_FLAG)
        override fun draw(canvas: Canvas) {
            if (!isVisible) return
            val cx = bounds.exactCenterX()
            val cy = bounds.exactCenterY()
            ink.color = Color.rgb(15, 20, 28)
            canvas.drawCircle(cx, cy, radius.toFloat(), ink)
            ink.style = Paint.Style.STROKE
            ink.strokeWidth = density.coerceAtLeast(1f) * 1.6f
            ink.color = ArenaStyle.gold
            canvas.drawCircle(cx, cy, radius - ink.strokeWidth, ink)
            ink.style = Paint.Style.FILL
            canvas.drawCircle(cx, cy, density.coerceAtLeast(1f), ink)
        }
        override fun setAlpha(alpha: Int) {}
        override fun setColorFilter(colorFilter: ColorFilter?) {}
        @Deprecated("Deprecated in Android")
        override fun getOpacity() = PixelFormat.TRANSLUCENT
    }

    fun show() {
        decor.overlay.add(marker)
        reveal()
        decor.viewTreeObserver.addOnWindowFocusChangeListener { focused ->
            if (focused) reveal()
            else {
                animation?.cancel()
                selectDown = false
                decor.removeCallbacks(hideMarker)
                marker.setVisible(false, false)
            }
        }
        decor.addOnLayoutChangeListener { _, _, _, _, _, _, _, _, _ -> place() }
        decor.addOnAttachStateChangeListener(object : View.OnAttachStateChangeListener {
            override fun onViewAttachedToWindow(view: View) = Unit
            override fun onViewDetachedFromWindow(view: View) {
                animation?.cancel()
                decor.removeCallbacks(hideMarker)
                selectDown = false
            }
        })
        place()
    }

    private fun reveal() {
        marker.setVisible(true, false)
        decor.removeCallbacks(hideMarker)
        decor.postDelayed(hideMarker, 5000)
    }

    private fun place() {
        if (decor.width < 1 || decor.height < 1) return
        x = if (x < 0) decor.width / 2f else x.coerceIn(0f, (decor.width - 1).toFloat())
        y = if (y < 0) decor.height / 2f else y.coerceIn(0f, (decor.height - 1).toFloat())
        marker.setBounds(x.toInt() - radius, y.toInt() - radius, x.toInt() + radius, y.toInt() + radius)
    }

    fun dispatch(event: KeyEvent): Boolean {
        if (decor.width < 1 || decor.height < 1) return false
        reveal()
        place()
        when (event.keyCode) {
            KeyEvent.KEYCODE_DPAD_CENTER, KeyEvent.KEYCODE_ENTER, KeyEvent.KEYCODE_NUMPAD_ENTER -> {
                if (event.action == KeyEvent.ACTION_DOWN) selectDown = true
                if (event.action == KeyEvent.ACTION_UP) {
                    val click = selectDown && !event.isCanceled
                    selectDown = false
                    if (click) tap()
                }
                return true
            }
            KeyEvent.KEYCODE_PAGE_UP, KeyEvent.KEYCODE_PAGE_DOWN -> {
                if (event.action == KeyEvent.ACTION_DOWN) wheel(0, if (event.keyCode == KeyEvent.KEYCODE_PAGE_UP) -3 else 3)
                return true
            }
        }
        val dx = when (event.keyCode) { KeyEvent.KEYCODE_DPAD_LEFT -> -1; KeyEvent.KEYCODE_DPAD_RIGHT -> 1; else -> 0 }
        val dy = when (event.keyCode) { KeyEvent.KEYCODE_DPAD_UP -> -1; KeyEvent.KEYCODE_DPAD_DOWN -> 1; else -> 0 }
        if (dx == 0 && dy == 0) return false
        if (event.action == KeyEvent.ACTION_DOWN) {
            // Keep all four cursor directions free inside web content.  Vertical D-pad
            // becomes scrolling only in the visible right-edge scroll rail.
            if (dy != 0 && scrollWebPageInRail(dy)) return true
            val step = density * when {
                event.repeatCount > 10 -> 48
                event.repeatCount > 3 -> 32
                else -> 17
            }
            val nextX = (if (animation?.isRunning == true) targetX else x) + dx * step
            val nextY = (if (animation?.isRunning == true) targetY else y) + dy * step
            val atWindowEdge = nextX < 0 || nextY < 0 || nextX >= decor.width || nextY >= decor.height
            val atContentEdge = dx != 0 && event.repeatCount > 1 && atScrollableEdge(dx, dy, nextX, nextY)
            if ((atWindowEdge && dy == 0) || atContentEdge) wheel(dx, dy)
            if (!atContentEdge) moveTo(nextX, nextY)
        }
        return true
    }

    private fun scrollWebPageInRail(direction: Int): Boolean {
        val target = webViewAtCursor(decor) ?: return false
        val bounds = Rect()
        if (!target.getGlobalVisibleRect(bounds)) return false
        val decorPosition = IntArray(2)
        decor.getLocationOnScreen(decorPosition)
        val cursorScreenX = decorPosition[0] + x
        val railWidth = (density * 52).toInt()
        if (cursorScreenX < bounds.right - railWidth) return false
        val before = target.scrollY
        target.scrollBy(0, direction * (density * 104).toInt())
        return target.scrollY != before
    }

    private fun webViewAtCursor(view: View): WebView? {
        val bounds = Rect()
        if (!view.isShown || !view.getGlobalVisibleRect(bounds) || !containsCursor(bounds, x.toInt(), y.toInt())) return null
        if (view is ViewGroup) {
            for (index in view.childCount - 1 downTo 0) webViewAtCursor(view.getChildAt(index))?.let { return it }
        }
        return view as? WebView
    }

    private fun moveTo(nextX: Float, nextY: Float) {
        targetX = nextX.coerceIn(0f, (decor.width - 1).toFloat())
        targetY = nextY.coerceIn(0f, (decor.height - 1).toFloat())
        animation?.cancel()
        val startX = x
        val startY = y
        animation = ValueAnimator.ofFloat(0f, 1f).apply {
            duration = 68
            interpolator = DecelerateInterpolator()
            addUpdateListener {
                val fraction = it.animatedValue as Float
                x = startX + (targetX - startX) * fraction
                y = startY + (targetY - startY) * fraction
                place()
            }
            start()
        }
    }

    private fun atScrollableEdge(dx: Int, dy: Int, nextX: Float, nextY: Float): Boolean {
        val sx = x.toInt()
        val sy = y.toInt()
        val decorPosition = IntArray(2)
        decor.getLocationOnScreen(decorPosition)
        val nextScreenX = decorPosition[0] + nextX
        val nextScreenY = decorPosition[1] + nextY
        val rect = Rect()
        fun hit(view: View): Boolean {
            if (!view.isShown || !view.getGlobalVisibleRect(rect) || !containsCursor(rect, sx, sy)) return false
            if (view is ViewGroup) {
                for (i in view.childCount - 1 downTo 0) if (hit(view.getChildAt(i))) return true
            }
            if (view !is ScrollView && view !is HorizontalScrollView && view !is WebView) return false
            view.getGlobalVisibleRect(rect)
            return (dx != 0 && view.canScrollHorizontally(dx) && (nextScreenX < rect.left || nextScreenX >= rect.right)) ||
                (dy != 0 && view.canScrollVertically(dy) && (nextScreenY < rect.top || nextScreenY >= rect.bottom))
        }
        return hit(decor)
    }

    /** Cursor coordinates are decor-local while visible bounds are screen-global. */
    private fun containsCursor(bounds: Rect, localX: Int, localY: Int): Boolean {
        val decorPosition = IntArray(2)
        decor.getLocationOnScreen(decorPosition)
        return bounds.contains(decorPosition[0] + localX, decorPosition[1] + localY)
    }

    private fun tap() {
        animation?.cancel()
        val target = clickTarget(decor)
        if (target != null && target !is WebView && target !is EditText && target !is SeekBar) {
            target.performClick()
            return
        }
        val now = SystemClock.uptimeMillis()
        for (action in listOf(MotionEvent.ACTION_DOWN, MotionEvent.ACTION_UP)) {
            val event = MotionEvent.obtain(now, now, action, x, y, 0).apply { source = InputDevice.SOURCE_TOUCHSCREEN }
            try { window.superDispatchTouchEvent(event) } finally { event.recycle() }
        }
    }

    private fun clickTarget(view: View): View? {
        val bounds = Rect()
        if (!view.isShown || !view.isEnabled || !view.getGlobalVisibleRect(bounds) ||
            !containsCursor(bounds, x.toInt(), y.toInt())) return null
        if (view is WebView || view is EditText || view is SeekBar) return view
        if (view is ViewGroup) {
            for (index in view.childCount - 1 downTo 0) clickTarget(view.getChildAt(index))?.let { return it }
        }
        return view.takeIf { it.isClickable }
    }

    private fun wheel(dx: Int, dy: Int) {
        val now = SystemClock.uptimeMillis()
        val pointer = MotionEvent.PointerProperties().apply { id = 0; toolType = MotionEvent.TOOL_TYPE_MOUSE }
        val coords = MotionEvent.PointerCoords().apply {
            x = this@TvCursor.x
            y = this@TvCursor.y
            setAxisValue(MotionEvent.AXIS_HSCROLL, dx.toFloat())
            setAxisValue(MotionEvent.AXIS_VSCROLL, -dy.toFloat())
        }
        val event = MotionEvent.obtain(now, now, MotionEvent.ACTION_SCROLL, 1, arrayOf(pointer),
            arrayOf(coords), 0, 0, 1f, 1f, 0, 0, InputDevice.SOURCE_MOUSE, 0)
        try { window.superDispatchGenericMotionEvent(event) } finally { event.recycle() }
    }
}

open class TvCursorDialog(context: Context) : Dialog(context) {
    private var cursor: TvCursor? = null
    override fun show() {
        super.show()
        if (isAndroidTv(context) && cursor == null) {
            cursor = window?.let { TvCursor(it).apply { show() } }
        }
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean =
        cursor?.dispatch(event) == true || super.dispatchKeyEvent(event)
}
