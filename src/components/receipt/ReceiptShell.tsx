/** Hidden thermal receipt markup used by window.print / print server payload. */
export function ReceiptShell() {
  return (
    <div id="ramaq-receipt-root" className="ramaq-receipt" aria-hidden="true">
      <div className="receipt-inner">
        <h1 className="receipt-store" data-r="store">
          الرمق
        </h1>
        <p className="receipt-header" data-r="header" />
        <div className="receipt-rule" />
        <p className="receipt-line">
          <span>رقم الطلب</span>
          <span className="tabular-nums" data-r="code" />
        </p>
        <p className="receipt-line">
          <span>التاريخ</span>
          <span className="tabular-nums" data-r="date" />
        </p>
        <p className="receipt-line">
          <span>العميل</span>
          <span data-r="customer" />
        </p>
        <p className="receipt-line">
          <span>الهاتف</span>
          <span className="tabular-nums" dir="ltr" data-r="phone" />
        </p>
        <p className="receipt-line">
          <span>المدينة</span>
          <span data-r="city" />
        </p>
        <div className="receipt-rule" />
        <div className="receipt-items" data-r="items" />
        <div className="receipt-rule" />
        <p className="receipt-line">
          <span>المجموع الفرعي</span>
          <span className="tabular-nums" data-r="subtotal" />
        </p>
        <p className="receipt-line">
          <span>الخصم</span>
          <span className="tabular-nums" data-r="discount" />
        </p>
        <p className="receipt-line">
          <span>التوصيل</span>
          <span className="tabular-nums" data-r="delivery" />
        </p>
        <p className="receipt-line receipt-total">
          <span>الإجمالي</span>
          <span className="tabular-nums" data-r="total" />
        </p>
        <p className="receipt-line">
          <span>النقاط</span>
          <span className="tabular-nums" data-r="points" />
        </p>
        <p className="receipt-line">
          <span>كود الخصم</span>
          <span data-r="code-applied" />
        </p>
        <p className="receipt-notes" data-r="notes" />
        <div className="receipt-rule" />
        <p className="receipt-footer" data-r="footer" />
      </div>
    </div>
  )
}
