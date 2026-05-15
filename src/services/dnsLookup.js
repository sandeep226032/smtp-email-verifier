/*
  dnsLookup.js
  ────────────
  Gets MX records for a domain.

  Critical distinction:
  "Domain doesn't exist"     → INVALID  (definitive)
  "DNS server had a problem" → UNKNOWN  (inconclusive)

  These are completely different situations and
  must be handled separately in verifier.js
*/



import dns from "dns/promises"
import { DEFINITIVE_NO_ERRORS, INCONCLUSIVE_ERRORS } from "../utils/constants.js";

// We no longer call dnsStandard.setServers() globally here.
// This allows the package to respect the user's system settings by default.

export async function getMxRecords(domain, customDnsServers = []) {
  try {
    // If user provided custom servers, use them for this request
    if (customDnsServers.length > 0) {
      dns.setServers(customDnsServers);
    }

    const records = await dns.resolveMx(domain)

    if (!records || records.length === 0) {
      // dns.resolveMx resolved but returned empty array
      // Means domain has no MX records — definitive invalid
      return {
        success: false,
        records: [],
        conclusive: true,        // ← we KNOW the answer
        error: "no_mx_records",
      }
    }

    // Sort by priority — lowest number = try first
    const sorted = records
      .sort((a, b) => a.priority - b.priority)
      .map(r => r.exchange)

    return {
      success: true,
      records: sorted,
      conclusive: true,
      error: null,
    }

  } catch (error) {
    const errorCode = error.code || "UNKNOWN"

    if (DEFINITIVE_NO_ERRORS.includes(errorCode)) {
      // We KNOW this domain has no mail server
      // Domain doesn't exist OR has no MX records
      return {
        success: false,
        records: [],
        conclusive: true,         // ← definitive answer
        error: errorCode,
        subresult: "no_mx_records",
      }
    }

    if (INCONCLUSIVE_ERRORS.includes(errorCode)) {
      // We DON'T KNOW — DNS infrastructure problem
      // Cannot say email is invalid — be honest
      return {
        success: false,
        records: [],
        conclusive: false,        // ← inconclusive answer
        error: errorCode,
        subresult: errorCode === "ETIMEOUT"
          ? "dns_timeout"
          : "dns_server_error",
      }
    }

    // Unexpected error we haven't seen before
    // Safe default = unknown, not invalid
    return {
      success: false,
      records: [],
      conclusive: false,          // ← unknown error = be safe
      error: errorCode,
      subresult: "dns_lookup_failed",
    }
  }
}

// export default { getMxRecords }