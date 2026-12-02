export type ActionItem = {
  id: string
  text: string
  owner: string | null
  due: string | null
  source: string
}

const ACTION_VERBS =
  /\b(will|should|needs? to|need to|has to|have to|going to|gonna|must|please|can you|could you|let'?s|follow[- ]?up|send|schedule|review|share|draft|update|fix|book|prepare|confirm|ship|fix|circle back|take a look)\b/i

const EXPLICIT =
  /^(?:[-*•]\s*)?(?:\[\s*[xX ]?\s*\]\s*)?(?:TODO|Action(?:\s*item)?|AI|Next\s*steps?|Follow[- ]?ups?)\s*[:\-–—]\s*(.+)$/i

const OWNER_PREFIX =
  /^(?:[-*•]\s*)?(?:\[\s*[xX ]?\s*\]\s*)?([A-Z][a-z]+(?:\s[A-Z][a-z]+)?|@[A-Za-z][\w.-]*)\s*(?:will|to|should|:)\s+(.+)$/

const DUE_PATTERNS: Array<{ re: RegExp; pick: (m: RegExpMatchArray) => string }> = [
  { re: /\bby\s+(eod|eow|eom)\b/i, pick: (m) => m[1].toUpperCase() },
  { re: /\bby\s+(end of (?:day|week|month))\b/i, pick: (m) => m[1] },
  { re: /\bby\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i, pick: (m) => title(m[1]) },
  { re: /\bby\s+(tomorrow|today|next week|next month)\b/i, pick: (m) => title(m[1]) },
  { re: /\bby\s+(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)\b/i, pick: (m) => m[1] },
  { re: /\bby\s+((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(?:,?\s*\d{4})?)\b/i, pick: (m) => title(m[1]) },
  { re: /\bdue\s*:?\s*([^\n,;.]+)/i, pick: (m) => m[1].trim() },
]

function title(value: string) {
  return value.replace(/\b\w/g, (c) => c.toUpperCase())
}

function cleanText(raw: string) {
  return raw
    .replace(/^[-*•]\s*/, '')
    .replace(/^\[\s*[xX ]?\s*\]\s*/, '')
    .replace(/^(?:TODO|Action(?:\s*item)?|AI|Next\s*steps?|Follow[- ]?ups?)\s*[:\-–—]\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function findDue(line: string): string | null {
  for (const { re, pick } of DUE_PATTERNS) {
    const match = line.match(re)
    if (match) return pick(match)
  }
  return null
}

function findOwner(line: string, fallbackSpeaker: string | null): string | null {
  const at = line.match(/@([A-Za-z][\w.-]*)/)
  if (at) return at[1]

  const owned = line.match(
    /\b([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)\s+(?:will|should|needs? to|is going to|to)\b/,
  )
  if (owned) return owned[1]

  const assigned = line.match(/\b(?:assign(?:ed)? to|owner)\s*:?\s*([A-Za-z][\w.-]*)/i)
  if (assigned) return assigned[1]

  return fallbackSpeaker
}

function speakerFrom(line: string): string | null {
  const match = line.match(/^([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)\s*:\s+(.+)$/)
  return match ? match[1] : null
}

function looksLikeAction(line: string) {
  if (EXPLICIT.test(line)) return true
  if (/^\s*[-*•]\s*\[\s*[xX ]?\s*\]/.test(line)) return true
  if (ACTION_VERBS.test(line) && line.length > 12 && line.length < 220) return true
  if (/\bfollow[- ]?up\b/i.test(line)) return true
  return false
}

function makeId(seed: string, index: number) {
  return `a-${index}-${seed.length}-${seed.slice(0, 12).replace(/\W/g, '').toLowerCase()}`
}

export function extractActionItems(notes: string): ActionItem[] {
  const lines = notes
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  const items: ActionItem[] = []
  const seen = new Set<string>()
  let currentSpeaker: string | null = null

  lines.forEach((line, index) => {
    const speaker = speakerFrom(line)
    if (speaker) {
      currentSpeaker = speaker
    }

    const content = speaker ? line.replace(/^[^:]+:\s*/, '') : line
    if (!looksLikeAction(content) && !looksLikeAction(line)) return

    let text = content
    let owner: string | null = null

    const explicit = content.match(EXPLICIT) || line.match(EXPLICIT)
    if (explicit) text = explicit[1]

    const owned = content.match(OWNER_PREFIX) || line.match(OWNER_PREFIX)
    if (owned) {
      owner = owned[1].replace(/^@/, '')
      text = owned[2]
    }

    text = cleanText(text)
    if (text.length < 8) return

    owner = owner || findOwner(line, currentSpeaker)
    const due = findDue(line)
    const key = `${owner ?? ''}|${text.toLowerCase()}`
    if (seen.has(key)) return
    seen.add(key)

    items.push({
      id: makeId(text, index),
      text,
      owner,
      due,
      source: line,
    })
  })

  return items
}

export const SAMPLE_NOTES = `Product sync — Mar 12

Maya: Shipping the onboarding rewrite this week. Will share the draft by Thursday.
Jordan: Can you review the pricing FAQ before Friday?
Priya: I'll update the Stripe test mode keys today.
Action: Book customer interviews for next week — Maya
- [ ] Follow up with Acme on the pilot kickoff by EOD
TODO: Send recap email to the wider team
Jordan will circle back on analytics dashboards next Monday.
Priya: Need to confirm the domain for the waitlist page.
`
