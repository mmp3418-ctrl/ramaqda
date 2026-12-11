import { useEffect, useState } from 'react'
import { ReceiptDocument } from '@/components/receipt/ReceiptDocument'
import {
  registerReceiptHost,
  type ReceiptPayload,
} from '@/utils/receiptPrint'

/** Mount point for window.print — kept off-screen until print mode. */
export function ReceiptShell() {
  const [payload, setPayload] = useState<ReceiptPayload | null>(null)

  useEffect(() => registerReceiptHost(setPayload), [])

  if (!payload) {
    return (
      <div
        id="ramaq-receipt-root"
        className="ramaq-receipt ramaq-receipt--print"
        aria-hidden="true"
      />
    )
  }

  return (
    <ReceiptDocument
      id="ramaq-receipt-root"
      payload={payload}
      mode="print"
    />
  )
}
