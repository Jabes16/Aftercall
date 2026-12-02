const USAGE_KEY = 'aftercall.usage.v1'
const WAITLIST_KEY = 'aftercall.waitlist.v1'
const FREE_LIMIT = 3

type UsageState = {
  count: number
  day: string
}

function todayKey() {
  return new Date().toISOString().slice(0, 10)
}

function readUsage(): UsageState {
  try {
    const raw = localStorage.getItem(USAGE_KEY)
    if (!raw) return { count: 0, day: todayKey() }
    const parsed = JSON.parse(raw) as UsageState
    if (parsed.day !== todayKey()) return { count: 0, day: todayKey() }
    return parsed
  } catch {
    return { count: 0, day: todayKey() }
  }
}

function writeUsage(state: UsageState) {
  localStorage.setItem(USAGE_KEY, JSON.stringify(state))
}

export function getRemainingFreeRuns() {
  const usage = readUsage()
  return Math.max(0, FREE_LIMIT - usage.count)
}

export function canExtract() {
  return getRemainingFreeRuns() > 0
}

export function recordExtraction() {
  const usage = readUsage()
  writeUsage({ day: todayKey(), count: usage.count + 1 })
}

export function saveWaitlistEmail(email: string) {
  localStorage.setItem(WAITLIST_KEY, JSON.stringify({ email, at: Date.now() }))
}

export function getWaitlistEmail() {
  try {
    const raw = localStorage.getItem(WAITLIST_KEY)
    if (!raw) return null
    return (JSON.parse(raw) as { email: string }).email
  } catch {
    return null
  }
}

export { FREE_LIMIT }
