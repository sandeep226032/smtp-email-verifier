/*
  verifier.js
  ───────────
  Main public API — ties all modules together.

  Order of operations:
  1. Normalize + Validate syntax
  2. Typo detection
  3. DNS MX lookup      (conclusive vs inconclusive)
  4. SMTP verification  (try each MX server in priority order)

  Every change from previous discussions included:
  ✅ normalizeAndValidate instead of validateSyntax
  ✅ normalized email used for ALL subsequent steps
  ✅ original email preserved in result
  ✅ DNS conclusive vs inconclusive handling
  ✅ SMTP tries all MX servers before giving up
  ✅ normalized flag in result shows if input was cleaned
*/

import { normalizeAndValidate } from "./services/syntaxValidator.js"
import { getDidYouMean } from "./services/typoDetector.js"
import { getMxRecords } from "./services/dnsLookup.js"
import { checkSmtp } from "./services/smtpClient.js"
import { RESULT_CODES } from "./utils/constants.js"


export async function verifyEmail(email, options = {}) {

  const { dnsServers = [] } = options;
  const startTime = Date.now()

  // ── Base result shape ────────────────────────────
  // All fields defined upfront — no surprise undefined fields

  const result = {
    email: null,         // normalized email
    original: email,     // raw input
    result: "unknown",
    resultcode: RESULT_CODES.unknown,
    subresult: null,
    domain: null,
    mxRecords: [],
    didyoumean: null,
    normalized: false,
    executiontime: 0,
    error: null,
    timestamp: new Date().toISOString(),
  }


  // ── Helper: finish and return ────────────────────

  function finish(updates) {

    const elapsed =
      (Date.now() - startTime) / 1000

    const finalResult =
      updates.result || result.result

    return {
      ...result,
      ...updates,

      resultcode:
        RESULT_CODES[finalResult],

      executiontime:
        Math.round(elapsed * 100) / 100,
    }
  }


  // ── Step 1: Normalize + Validate syntax ──────────

  /*
    normalizeAndValidate:
    1. cleans input
    2. validates cleaned input
  */

  const syntaxCheck =
    normalizeAndValidate(email)

  // Store normalized email
  result.email =
    syntaxCheck.normalized

  // Did normalization modify input?
  result.normalized =
    syntaxCheck.changes.length > 0


  // Invalid syntax
  if (!syntaxCheck.valid) {

    return finish({
      result: "invalid",
      subresult: syntaxCheck.reason,
    })
  }


  // Use normalized email everywhere after this
  const cleanEmail =
    syntaxCheck.normalized

  const domain =
    cleanEmail.split("@")[1]

  result.domain = domain


  // ── Step 2: Typo Detection ───────────────────────

  /*
    Run before expensive network calls.

    Example:
    user@gmial.com
    → user@gmail.com
  */

  const suggestion =
    getDidYouMean(cleanEmail)

  if (suggestion) {

    return finish({
      result: "invalid",
      subresult: "typo_detected",
      didyoumean: suggestion,
    })
  }


  // ── Step 3: DNS MX Lookup ────────────────────────

  /*
    Conclusive failure:
      → invalid

    Inconclusive failure:
      → unknown
  */

  const dnsResult =
    await getMxRecords(domain, dnsServers)

  result.mxRecords =
    dnsResult.records


  if (!dnsResult.success) {

    // Definitive DNS failure
    if (dnsResult.conclusive) {

      return finish({
        result: "invalid",

        subresult:
          dnsResult.subresult ||
          "no_mx_records",

        error: dnsResult.error,
      })
    }

    // Timeout / infrastructure issue
    else {

      return finish({
        result: "unknown",

        subresult:
          dnsResult.subresult ||
          "dns_lookup_failed",

        error: dnsResult.error,
      })
    }
  }


  // ── Step 4: SMTP Verification ────────────────────

  /*
    Try each MX server in order.

    Stop immediately on:
    → valid
    → invalid

    Continue on:
    → timeout
    → greylist
    → temporary issue
  */

  let lastSmtpError = null


  for (const mxHost of dnsResult.records) {

    try {

      const smtpResult =
        await checkSmtp(
          mxHost,
          cleanEmail
        )


      // Mailbox exists
      if (smtpResult.result === "valid") {

        return finish({
          result: "valid",
          subresult:
            smtpResult.subresult,
        })
      }


      // Mailbox does not exist
      if (smtpResult.result === "invalid") {

        return finish({
          result: "invalid",
          subresult:
            smtpResult.subresult,
        })
      }


      // Unknown result
      // Try next MX server
      lastSmtpError =
        smtpResult.subresult

    } catch (err) {

      // Unexpected SMTP exception
      // Try next MX server

      lastSmtpError =
        err.message
    }
  }


  // All MX servers exhausted

  return finish({
    result: "unknown",
    subresult: "all_servers_exhausted",
    error: lastSmtpError,
  })
}