import { supabase } from '@/lib/supabase'
import type {
  PrinterPaperWidth,
  PrinterSettings,
  PrinterSettingsUpdate,
} from '@/types/database'
import {
  asBool,
  asTrimmedString,
  assertWrittenRow,
  nowIso,
  stripUndefined,
} from '@/utils/persist'
import { throwIfError } from '@/utils/supabaseError'
import { withRetry } from '@/utils/retry'

const PRINTER_ID = 1
const LOCAL_KEY = 'ramaq_printer_settings_v1'

function isMissingTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false
  return (
    error.code === 'PGRST205' ||
    /could not find the table/i.test(error.message || '') ||
    /schema cache/i.test(error.message || '')
  )
}

function normalizePaperWidth(raw: unknown): PrinterPaperWidth {
  return String(raw).trim() === '58mm' ? '58mm' : '80mm'
}

export function defaultPrinterSettings(): PrinterSettings {
  return {
    id: PRINTER_ID,
    enabled: true,
    paper_width: '80mm',
    header_note_ar: 'الرمق — إكسسوارات أنيقة',
    footer_note_ar: 'شكراً لتسوقكم من الرمق',
    print_server_url: '',
    auto_print: false,
    updated_at: '',
  }
}

function normalize(row: Record<string, unknown>): PrinterSettings {
  return {
    id: Number(row.id) || PRINTER_ID,
    enabled: row.enabled !== false,
    paper_width: normalizePaperWidth(row.paper_width),
    header_note_ar: asTrimmedString(row.header_note_ar),
    footer_note_ar: asTrimmedString(row.footer_note_ar),
    print_server_url: asTrimmedString(row.print_server_url),
    auto_print: asBool(row.auto_print, false),
    updated_at: asTrimmedString(row.updated_at),
  }
}

function readLocal(): PrinterSettings | null {
  try {
    const raw = localStorage.getItem(LOCAL_KEY)
    if (!raw) return null
    return normalize(JSON.parse(raw) as Record<string, unknown>)
  } catch {
    return null
  }
}

function writeLocal(settings: PrinterSettings): void {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(settings))
  } catch {
    // ignore quota / private mode
  }
}

export async function getPrinterSettings(): Promise<PrinterSettings> {
  return withRetry(async () => {
    const { data, error } = await supabase
      .from('printer_settings')
      .select('*')
      .eq('id', PRINTER_ID)
      .maybeSingle()

    if (isMissingTable(error)) {
      return readLocal() ?? defaultPrinterSettings()
    }

    throwIfError(error, 'تعذر تحميل إعدادات الطابعة')

    if (!data) {
      return readLocal() ?? defaultPrinterSettings()
    }

    const normalized = normalize(data as Record<string, unknown>)
    writeLocal(normalized)
    return normalized
  })
}

export async function updatePrinterSettings(
  patch: PrinterSettingsUpdate,
): Promise<PrinterSettings> {
  return withRetry(async () => {
    let current = readLocal() ?? defaultPrinterSettings()
    const { data: existing, error: readError } = await supabase
      .from('printer_settings')
      .select('*')
      .eq('id', PRINTER_ID)
      .maybeSingle()

    if (!isMissingTable(readError) && !readError && existing) {
      current = normalize(existing as Record<string, unknown>)
    } else if (!isMissingTable(readError) && readError) {
      throwIfError(readError, 'تعذر تحميل إعدادات الطابعة')
    }

    const next: PrinterSettings = {
      id: PRINTER_ID,
      enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : current.enabled,
      paper_width: patch.paper_width
        ? normalizePaperWidth(patch.paper_width)
        : current.paper_width,
      header_note_ar:
        patch.header_note_ar !== undefined
          ? asTrimmedString(patch.header_note_ar)
          : current.header_note_ar,
      footer_note_ar:
        patch.footer_note_ar !== undefined
          ? asTrimmedString(patch.footer_note_ar)
          : current.footer_note_ar,
      print_server_url:
        patch.print_server_url !== undefined
          ? asTrimmedString(patch.print_server_url)
          : current.print_server_url,
      auto_print:
        patch.auto_print !== undefined
          ? Boolean(patch.auto_print)
          : current.auto_print,
      updated_at: nowIso(),
    }

    const payload = stripUndefined({
      id: PRINTER_ID,
      enabled: next.enabled,
      paper_width: next.paper_width,
      header_note_ar: next.header_note_ar,
      footer_note_ar: next.footer_note_ar,
      print_server_url: next.print_server_url,
      auto_print: next.auto_print,
      updated_at: next.updated_at,
    })

    const { data, error } = await supabase
      .from('printer_settings')
      .upsert(payload, { onConflict: 'id' })
      .select('*')
      .single()

    if (isMissingTable(error)) {
      writeLocal(next)
      return next
    }

    const row = assertWrittenRow(data, error, 'تعذر حفظ إعدادات الطابعة')
    const saved = normalize(row as Record<string, unknown>)
    writeLocal(saved)
    return saved
  })
}
