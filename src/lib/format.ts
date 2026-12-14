import { parseDay } from './route.ts'

const WD = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
const WD_LONG = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

export const money = (cents: number) => `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`
export const weekdayShort = (day: string) => WD[parseDay(day).getUTCDay()]
export const weekdayLong = (day: string) => WD_LONG[parseDay(day).getUTCDay()]
export const dateNum = (day: string) => String(parseDay(day).getUTCDate())
export const monthShort = (day: string) => MON[parseDay(day).getUTCMonth()]
export const dayLabel = (day: string) => `${weekdayShort(day)} ${monthShort(day)} ${dateNum(day)}`
export const dayLong = (day: string) => `${weekdayLong(day)} ${monthShort(day)} ${dateNum(day)}`

/** Today's calendar day where the visitor is. */
export function today(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export const minutes = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} HR ${m % 60} MIN` : `${m} MIN`)
