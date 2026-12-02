import { useEffect, useRef, useState } from 'react'
import type { DebtRepaymentEntry } from '../../../shared/ipc'
import { toCurrency } from '../../../shared/stock'
import { ChevronDownIcon } from './Icons'

interface DayDebtPaidChipProps {
  repayments: DebtRepaymentEntry[]
}

interface CustomerTotal {
  name: string
  cash: number
  mpesa: number
}

// The day header only has room for one figure, so the cash / M-Pesa split and who paid
// open in a pane on demand. Voided repayments are left out: that money went back.
export function DayDebtPaidChip({ repayments }: DayDebtPaidChipProps) {
  const [open, setOpen] = useState(false)
  const wrapper = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const live = repayments.filter((r) => r.status !== 'VOID')
  if (live.length === 0) return null

  const cash = live.filter((r) => r.paymentMethod === 'CASH').reduce((sum, r) => sum + r.amountPaid, 0)
  const mpesa = live.filter((r) => r.paymentMethod === 'MPESA').reduce((sum, r) => sum + r.amountPaid, 0)
  const total = cash + mpesa
  const cashCount = live.filter((r) => r.paymentMethod === 'CASH').length
  const mpesaCount = live.length - cashCount

  const byCustomer = new Map<string, CustomerTotal>()
  for (const r of live) {
    const key = r.customerName.trim().toLowerCase()
    const row = byCustomer.get(key) ?? { name: r.customerName, cash: 0, mpesa: 0 }
    if (r.paymentMethod === 'CASH') row.cash += r.amountPaid
    else row.mpesa += r.amountPaid
    byCustomer.set(key, row)
  }
  const customers = [...byCustomer.values()].sort((a, b) => b.cash + b.mpesa - (a.cash + a.mpesa))
  const cashShare = total > 0 ? (cash / total) * 100 : 0

  return (
    <span ref={wrapper} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        title="Debt customers paid back this day. Click to see cash and M-Pesa, and who paid."
        className={`-my-0.5 inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 font-medium transition-colors ${
          open
            ? 'bg-emerald-500 text-white'
            : 'text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-500/10'
        }`}
      >
        Debt paid: {toCurrency(total)}
        <ChevronDownIcon
          width={11}
          height={11}
          className={`transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-30 mt-2 w-72 overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-xl dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-baseline justify-between gap-2 border-b border-slate-100 px-3 py-2 dark:border-slate-800">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Debt paid this day</span>
            <span className="text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {toCurrency(total)}
            </span>
          </div>

          <div className="px-3 pb-2 pt-2.5">
            <div className="flex h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div className="h-full bg-emerald-500" style={{ width: `${cashShare}%` }} />
              <div className="h-full bg-sky-500" style={{ width: `${100 - cashShare}%` }} />
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <SplitTile label="Cash" amount={cash} count={cashCount} dot="bg-emerald-500" />
              <SplitTile label="M-Pesa" amount={mpesa} count={mpesaCount} dot="bg-sky-500" />
            </div>
          </div>

          <div className="border-t border-slate-100 px-3 pb-1 pt-2 dark:border-slate-800">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              {customers.length} customer{customers.length === 1 ? '' : 's'} paid
            </div>
          </div>
          <div className="max-h-48 overflow-y-auto px-3 pb-2">
            {customers.map((c) => (
              <div key={c.name} className="flex items-center justify-between gap-2 py-1.5">
                <span className="truncate text-xs font-medium text-slate-700 dark:text-slate-200">{c.name}</span>
                <span className="flex shrink-0 items-center gap-1.5">
                  {c.cash > 0 && <MethodTag label="Cash" dot="bg-emerald-500" />}
                  {c.mpesa > 0 && <MethodTag label="M-Pesa" dot="bg-sky-500" />}
                  <span className="text-xs font-bold tabular-nums text-slate-800 dark:text-slate-100">
                    {toCurrency(c.cash + c.mpesa)}
                  </span>
                </span>
              </div>
            ))}
          </div>

          <div className="border-t border-slate-100 bg-slate-50 px-3 py-2 text-[11px] leading-snug text-slate-400 dark:border-slate-800 dark:bg-slate-800/50">
            Not part of Revenue. Those goods were counted on the day they were sold on credit.
          </div>
        </div>
      )}
    </span>
  )
}

function SplitTile({ label, amount, count, dot }: { label: string; amount: number; count: number; dot: string }) {
  return (
    <div className="rounded-lg bg-slate-50 px-2.5 py-2 dark:bg-slate-800/60">
      <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
        <span className={`h-2 w-2 rounded-full ${dot}`} />
        {label}
      </div>
      <div className="mt-0.5 text-sm font-bold tabular-nums text-slate-800 dark:text-slate-100">{toCurrency(amount)}</div>
      <div className="text-[10px] text-slate-400">
        {count} payment{count === 1 ? '' : 's'}
      </div>
    </div>
  )
}

function MethodTag({ label, dot }: { label: string; dot: string }) {
  return (
    <span className="flex items-center gap-1 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {label}
    </span>
  )
}
