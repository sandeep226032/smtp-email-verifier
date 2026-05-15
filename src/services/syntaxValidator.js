/*
  syntaxValidator.js
  ──────────────────
  Order of operations:
  1. Normalize  ← trim, invisible chars, lowercase
  2. Validate   ← regex + additional checks
*/


// ── Step 1: Normalize ──────────────────────────────
export function normalize(email) {
  if (!email || typeof email !== "string") {
    return { normalized: email, changes: [] }
  }

  const changes = []
  let value = email

  // 1. Trim leading/trailing whitespace
  const trimmed = value.trim()
  if (trimmed !== value) {
    changes.push("trimmed_whitespace")
    value = trimmed
  }

  // 2. Remove invisible unicode characters
  // These sneak in from copy-paste (PDFs, Word docs, websites)
  // and are completely invisible to the human eye
  const cleaned = value.replace(
    /[\u200b\u200c\u200d\ufeff\u00a0]/g, ""
  )
  if (cleaned !== value) {
    changes.push("removed_invisible_chars")
    value = cleaned
  }

  // 3. Remove any accidental internal spaces
  // "user @gmail.com" or "user@ gmail.com"
  const noSpaces = value.replace(/\s+/g, "")
  if (noSpaces !== value) {
    changes.push("removed_internal_spaces")
    value = noSpaces
  }

  // 4. Lowercase entire email
  // Email addresses are case-insensitive by RFC
  const lowered = value.toLowerCase()
  if (lowered !== value) {
    changes.push("lowercased")
    value = lowered
  }

  return { normalized: value, changes }
}


// ── Step 2: Validate ───────────────────────────────
export function validateSyntax(email) {
  if (!email || typeof email !== "string") {
    return { valid: false, reason: "empty_or_null" }
  }

  if (email.length > 254) {
    return { valid: false, reason: "too_long" }
  }

  if ((email.match(/@/g) || []).length > 1) {
    return { valid: false, reason: "multiple_at_symbols" }
  }

  const emailRegex = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/
  if (!emailRegex.test(email)) {
    return { valid: false, reason: "invalid_format" }
  }

  if (email.includes("..")) {
    return { valid: false, reason: "consecutive_dots" }
  }

  const localPart = email.split("@")[0]
  if (localPart.length > 64) {
    return { valid: false, reason: "local_part_too_long" }
  }

  return { valid: true, reason: null }
}


// ── Combined: normalize then validate ─────────────
// This is what verifier.js calls — one function, full picture
export function normalizeAndValidate(email) {
  const { normalized, changes } = normalize(email)
  const { valid, reason } = validateSyntax(normalized)

  return {
    original: email,
    normalized,
    changes,
    valid,
    reason,
  }
}


// module.exports = { normalize, validateSyntax, normalizeAndValidate }