import type { ReceiptPayload } from '@/utils/receiptPrint'
import { formatLyd } from '@/utils/money'

interface ReceiptDocumentProps {
  payload: ReceiptPayload
  /** `print` = hidden host for window.print; `preview` = on-screen editorial preview */
  mode?: 'print' | 'preview'
  id?: string
  className?: string
}

function ArchEmblem() {
  return (
    <svg
      className="receipt-emblem"
      viewBox="0 0 72 56"
      width="72"
      height="56"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M8 48 V22 Q36 2 64 22 V48"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      <path
        d="M14 48 V26 Q36 10 58 26 V48"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.75"
        strokeLinecap="round"
        opacity="0.55"
      />
      <line
        x1="8"
        y1="48"
        x2="64"
        y2="48"
        stroke="currentColor"
        strokeWidth="1"
      />
      <circle cx="36" cy="30" r="2.2" fill="currentColor" />
    </svg>
  )
}

export function ReceiptDocument({
  payload,
  mode = 'print',
  id,
  className = '',
}: ReceiptDocumentProps) {
  const showDiscount = payload.discount_amount > 0
  const showLoyalty =
    payload.points_earned > 0 || payload.points_redeemed > 0
  const showCode = Boolean(payload.applied_code?.trim())
  const showNotes = Boolean(payload.notes?.trim())
  const showAddress = Boolean(payload.address?.trim())
  const showHeader = Boolean(payload.header_note?.trim())
  const showFooter = Boolean(payload.footer_note?.trim())

  return (
    <article
      id={id}
      className={`ramaq-receipt ramaq-receipt--${mode} ${className}`.trim()}
      data-paper={payload.paper_width}
      data-mode={mode}
      dir="rtl"
      lang="ar"
      aria-hidden={mode === 'print' ? true : undefined}
    >
      <div className="receipt-sheet">
        <header className="receipt-brand">
          <div className="receipt-ornament receipt-ornament--top" aria-hidden />
          <ArchEmblem />
          <h1 className="receipt-store">{payload.store_name || 'الرَّمَق'}</h1>
          <p className="receipt-brand-en">RAMAQ</p>
          <span className="receipt-badge">فاتورةُ / واصِلةُ طَلَبٍ</span>
          {showHeader ? (
            <p className="receipt-header-note">{payload.header_note}</p>
          ) : null}
          <div className="receipt-ornament receipt-ornament--bottom" aria-hidden />
        </header>

        <section className="receipt-meta" aria-label="بَياناتُ الطَّلَبِ">
          <div className="receipt-meta-grid">
            <div className="receipt-meta-cell">
              <span className="receipt-label">رَقْمُ الطَّلَبِ</span>
              <span className="receipt-value tabular-nums">{payload.order_code}</span>
            </div>
            <div className="receipt-meta-cell">
              <span className="receipt-label">التَّاريخُ</span>
              <span className="receipt-value tabular-nums">{payload.date_label}</span>
            </div>
            <div className="receipt-meta-cell">
              <span className="receipt-label">الوَقْتُ</span>
              <span className="receipt-value tabular-nums">{payload.time_label}</span>
            </div>
            <div className="receipt-meta-cell">
              <span className="receipt-label">الحالَةُ</span>
              <span className="receipt-value receipt-status">{payload.status_label}</span>
            </div>
          </div>
        </section>

        <section className="receipt-customer" aria-label="بَياناتُ العَميلِ">
          <h2 className="receipt-section-title">بَياناتُ العَميلِ</h2>
          <div className="receipt-customer-grid">
            <p className="receipt-kv">
              <span className="receipt-label">الاسْمُ</span>
              <span className="receipt-value">{payload.customer_name || '—'}</span>
            </p>
            <p className="receipt-kv">
              <span className="receipt-label">الهاتِفُ</span>
              <span className="receipt-value tabular-nums" dir="ltr">
                {payload.customer_phone || '—'}
              </span>
            </p>
            <p className="receipt-kv">
              <span className="receipt-label">المَدينَةُ / المِنْطَقَةُ</span>
              <span className="receipt-value">{payload.city || '—'}</span>
            </p>
            {showAddress ? (
              <p className="receipt-kv receipt-kv--full">
                <span className="receipt-label">العُنْوانُ</span>
                <span className="receipt-value">{payload.address}</span>
              </p>
            ) : null}
          </div>
        </section>

        <section className="receipt-items-block" aria-label="تَفاصيلُ المُنْتَجاتِ">
          <h2 className="receipt-section-title">تَفاصيلُ المُنْتَجاتِ</h2>
          <div className="receipt-table">
            <div className="receipt-table-head" aria-hidden>
              <span>المُنْتَجُ</span>
              <span>الكَمِّيَّةُ</span>
              <span>السِّعْرُ</span>
              <span>الإِجْماليُّ</span>
            </div>
            <ul className="receipt-table-body">
              {payload.items.length === 0 ? (
                <li className="receipt-table-row receipt-table-row--empty">
                  <span>لا تُوجَدُ عَناصِرُ</span>
                </li>
              ) : (
                payload.items.map((item, idx) => (
                  <li
                    key={`${item.name}-${idx}`}
                    className="receipt-table-row"
                  >
                    <span className="receipt-item-name">{item.name}</span>
                    <span className="receipt-item-qty tabular-nums">
                      {item.qty}
                    </span>
                    <span className="receipt-item-price tabular-nums">
                      {formatLyd(item.price, 'ar')}
                    </span>
                    <span className="receipt-item-total tabular-nums">
                      {formatLyd(item.line_total, 'ar')}
                    </span>
                  </li>
                ))
              )}
            </ul>
          </div>
        </section>

        <section className="receipt-totals" aria-label="المُلَخَّصُ المالِيُّ">
          <div className="receipt-totals-card">
            <p className="receipt-total-line">
              <span>المَجْموعُ الفَرْعِيُّ</span>
              <span className="tabular-nums">
                {formatLyd(payload.subtotal, 'ar')}
              </span>
            </p>
            <p className="receipt-total-line">
              <span>رُسومُ التَّوْصيلِ</span>
              <span className="tabular-nums">
                {formatLyd(payload.delivery_fee, 'ar')}
              </span>
            </p>
            {showDiscount ? (
              <p className="receipt-total-line">
                <span>الخَصْمُ</span>
                <span className="tabular-nums">
                  −{formatLyd(payload.discount_amount, 'ar')}
                </span>
              </p>
            ) : null}
            {showLoyalty ? (
              <p className="receipt-total-line">
                <span>نِقاطُ الوَلاءِ</span>
                <span className="tabular-nums">
                  +{payload.points_earned}
                  {payload.points_redeemed > 0
                    ? ` / −${payload.points_redeemed}`
                    : ''}
                </span>
              </p>
            ) : null}
            {showCode ? (
              <p className="receipt-total-line">
                <span>كودُ الخَصْمِ</span>
                <span>{payload.applied_code}</span>
              </p>
            ) : null}
            <div className="receipt-grand">
              <span>الإِجْماليُّ النِّهائِيُّ</span>
              <span className="tabular-nums">
                {formatLyd(payload.total_amount, 'ar')}
              </span>
            </div>
          </div>
        </section>

        {showNotes ? (
          <section className="receipt-notes-block">
            <h2 className="receipt-section-title">مُلاحَظاتٌ</h2>
            <p className="receipt-notes">{payload.notes}</p>
          </section>
        ) : null}

        <footer className="receipt-footer-block">
          <div className="receipt-ref-box">
            <span className="receipt-label">مَرْجِعُ الواصِلَةِ</span>
            <span className="receipt-ref tabular-nums" dir="ltr">
              {payload.order_code}
            </span>
          </div>
          {showFooter ? (
            <p className="receipt-footer-note">{payload.footer_note}</p>
          ) : null}
          <p className="receipt-thanks">شُكْراً لِتَسَوُّقِكُمْ مِنْ {payload.store_name || 'الرَّمَق'}</p>
          <div className="receipt-ornament receipt-ornament--end" aria-hidden />
        </footer>
      </div>
    </article>
  )
}
