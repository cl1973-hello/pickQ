/* ---------------------------------------------------------------------------
 * 品牌标识：pickQ
 *   BrandMark —— 首页左上角的文字标识（pick + 紫色 Q）
 *   AppIcon   —— 白底矢量应用图标（与 BrandMark 同款字样）
 * ------------------------------------------------------------------------- */

/* 首页左上角标识：样式与 App 内其它位置的 pickQ 保持完全一致 */
export function BrandMark({ className = '', qSize = 28, pickSize = 't-body' }) {
  return (
    <span className={`flex items-baseline ${className}`}>
      <span className={`${pickSize} font-medium tracking-tight c-text`}>pick</span>
      <span
        className="ml-[3px] font-bold leading-none c-accent"
        style={{ fontSize: `${qSize}px` }}
      >
        Q
      </span>
    </span>
  )
}

/* 矢量应用图标：白底圆角方块 + pickQ 字样（深浅色下都可读） */
export function AppIcon({ size = 88, className = '', rounded = 'rounded-[22%]' }) {
  return (
    <span
      className={`grid shrink-0 place-items-center bg-white ${rounded} ${className}`}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        boxShadow:
          '0 1px 2px rgba(24,24,27,.10), 0 10px 26px -8px rgba(24,24,27,.22)'
      }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 120 120"
        width={size * 0.74}
        height={size * 0.74}
        role="img"
        aria-label="pickQ 应用图标"
      >
        <text
          x="11"
          y="71"
          fontSize="34"
          fontWeight="500"
          fill="#18181B"
          textLength="55"
          lengthAdjust="spacingAndGlyphs"
          fontFamily="system-ui, -apple-system, 'Segoe UI', 'PingFang SC', sans-serif"
        >
          pick
        </text>
        <text
          x="69"
          y="80"
          fontSize="56"
          fontWeight="700"
          fill="#7C3AED"
          textLength="40"
          lengthAdjust="spacingAndGlyphs"
          fontFamily="system-ui, -apple-system, 'Segoe UI', 'PingFang SC', sans-serif"
        >
          Q
        </text>
      </svg>
    </span>
  )
}
