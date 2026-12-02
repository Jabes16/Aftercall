export type ActionItem = {
  id: string
  text: string
  owner: string | null
  due: string | null
  source: string
}

const ACTION_VERBS =
  /\b(will|should|needs? to|need to|has to|have to|going to|gonna|must|please|can you|could you|let'?s|follow[- ]?up|send|schedule|review|share|draft|update|fix|book|prepare|confirm|ship|fix|circle back|take a look|i'?ll)\b/i

const EXPLICIT =
  /^(?:[-*•]\s*)?(?:\[\s*[xX ]?\s*\]\s*)?(?:TODO|Action(?:\s*item)?|AI|Next\s*steps?|Follow[- ]?ups?)\s*[:\-–—]\s*(.+)$/i

const BLOCKED_OWNERS = new Set([
  'action',
  'actions',
  'todo',
  'todos',
  'ai',
  'next',
  'follow',
  'followup',
  'owner',
  'need',
  'needs',
  'please',
  'team',
])

const DUE_PATTERNS: Array<{ re: RegExp; pick: (m: RegExpMatchArray) => string }> = [
  { re: /\b(?:by|before|due)\s+(eod|eow|eom)\b/i, pick: (m) => m[1].toUpperCase() },
  { re: /\b(?:by|before|due)\s+(end of (?:day|week|month))\b/i, pick: (m) => m[1] },
  {
    re: /\b(?:by|before|due)\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
    pick: (m) => title(m[1]),
  },
  {
    re: /\b(?:by|before|due)\s+(tomorrow|today|next week|next month)\b/i,
    pick: (m) => title(m[1]),
  },
  {
    re: /\bnext\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
    pick: (m) => `Next ${title(m[1])}`,
  },
  { re: /\b(?:by|before|due)\s+(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)\b/i, pick: (m) => m[1] },
  {
    re: /\b(?:by|before|due)\s+((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(?:,?\s*\d{4})?)\b/i,
    pick: (m) => title(m[1]),
  },
  { re: /\bdue\s*:?\s*([^\n,;.]+)/i, pick: (m) => m[1].trim() },
]

function title(value: string) {
  return value.replace(/\b\w/g, (c) => c.toUpperCase())
}

function normalizeOwner(value: string | null | undefined): string | null {
  if (!value) return null
  const cleaned = value.replace(/^@/, '').trim()
  if (!cleaned) return null
  if (BLOCKED_OWNERS.has(cleaned.toLowerCase())) return null
  if (!/^[A-Za-z][\w.\-]*(?:\s[A-Za-z][\w.\-]*)?$/.test(cleaned)) return null
  return cleaned
}

function cleanText(raw: string) {
  return raw
    .replace(/^[-*•]\s*/, '')
    .replace(/^\[\s*[xX ]?\s*\]\s*/, '')
    .replace(/^(?:TODO|Action(?:\s*item)?|AI|Next\s*steps?|Follow[- ]?ups?)\s*[:\-–—]\s*/i, '')
    .replace(/^[A-Z][a-z]+(?:\s[A-Z][a-z]+)?\s+(?:will|should|needs? to)\s+/i, '')
    .replace(/^I(?:'ll| will)\s+/i, '')
    .replace(/^Can you\s+/i, '')
    .replace(/^Could you\s+/i, '')
    .replace(/\s*[—–-]\s*[A-Z][a-z]+(?:\s[A-Z][a-z]+)?\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.?!]$/, '')
}

function findDue(line: string): string | null {
  for (const { re, pick } of DUE_PATTERNS) {
    const match = line.match(re)
    if (match) return pick(match)
  }
  return null
}

function findOwner(
  line: string,
  fallbackSpeaker: string | null,
  fromSpeakerLine: boolean,
): string | null {
  const at = line.match(/@([A-Za-z][\w.-]*)/)
  if (at) return normalizeOwner(at[1])

  const emDashOwner = line.match(/[—–-]\s*([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)\s*$/)
  if (emDashOwner) return normalizeOwner(emDashOwner[1])

  const owned = line.match(
    /\b([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)\s+(?:will|should|needs? to|is going to)\b/,
  )
  if (owned) return normalizeOwner(owned[1])

  const assigned = line.match(/\b(?:assign(?:ed)? to|owner)\s*:?\s*@?([A-Za-z][\w.-]*)/i)
  if (assigned) return normalizeOwner(assigned[1])

  if (fromSpeakerLine && /\bI(?:'ll| will| need to| need)\b/i.test(line)) {
    return normalizeOwner(fallbackSpeaker)
  }

  if (fromSpeakerLine && /\b(?:can you|could you|please)\b/i.test(line)) {
    return null
  }

  if (fromSpeakerLine) return normalizeOwner(fallbackSpeaker)
  return null
}

function speakerFrom(line: string): { speaker: string; content: string } | null {
  const match = line.match(/^([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)\s*:\s+(.+)$/)
  if (!match) return null
  const speaker = normalizeOwner(match[1])
  if (!speaker) return null
  return { speaker, content: match[2] }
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
    const spoken = speakerFrom(line)
    let content = line
    let fromSpeakerLine = false
    if (spoken) {
      currentSpeaker = spoken.speaker
      content = spoken.content
      fromSpeakerLine = true
    }

    if (!looksLikeAction(content) && !looksLikeAction(line)) return

    let text = content
    const explicit = content.match(EXPLICIT) || line.match(EXPLICIT)
    if (explicit) text = explicit[1]

    text = cleanText(text)
    if (text.length < 8) return

    const owner = findOwner(line, currentSpeaker, fromSpeakerLine)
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
