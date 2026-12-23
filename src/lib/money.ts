import { today } from './format'

/** How and when money moved. An empty account means the store's default cash or bank account for the mode. */
export interface MoneyInput { date: string; mode: string; moneyAccountId: number | '' }

export const PAY_MODES = ['CASH', 'BANK', 'UPI', 'CHEQUE'] as const

export const newMoney = (mode = 'BANK'): MoneyInput => ({ date: today(), mode, moneyAccountId: '' })

export const moneyBody = (m: MoneyInput) => ({ date: m.date, mode: m.mode, moneyAccountId: m.moneyAccountId || null })
