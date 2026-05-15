// SMTP response codes and what they mean
export const SMTP_CODES = {
  220: "service_ready",
  250: "mailbox_exists",       // ← valid
  450: "greylisted",           // ← unknown
  451: "server_error",         // ← unknown
  452: "insufficient_storage", // ← unknown
  550: "mailbox_does_not_exist", // ← invalid
  551: "user_not_local",       // ← invalid
  553: "mailbox_name_invalid", // ← invalid
}

// Result codes matching assignment spec
export const RESULT_CODES = {
  valid: 1,
  unknown: 3,
  invalid: 6,
}

// Known domains for typo detection
// Levenshtein runs against this list
export const KNOWN_DOMAINS = [
  "gmail.com",
  "yahoo.com",
  "hotmail.com",
  "outlook.com",
  "icloud.com",
  "protonmail.com",
  "aol.com",
]

// DNS errors that mean domain definitively has no mail server
// These are CERTAIN answers — domain is invalid for email
export const DEFINITIVE_NO_ERRORS = [
  "ENOTFOUND",  // domain does not exist at all
  "ENODATA",    // domain exists but has no MX records
  "ENORECORDS", // same as ENODATA on some systems
]

// DNS errors that mean we could not determine the answer
// These are UNCERTAIN — network/server problems, not domain problems
export const INCONCLUSIVE_ERRORS = [
  "ESERVFAIL",    // DNS server internal failure
  "ETIMEOUT",     // query timed out
  "ECONNREFUSED", // DNS server refused connection
  "ECONNRESET",   // connection reset mid-query
  "ENETUNREACH",  // network unreachable
]

// module.exports = { SMTP_CODES, RESULT_CODES, KNOWN_DOMAINS }