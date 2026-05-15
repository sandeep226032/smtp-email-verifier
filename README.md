# Email Verification Module

A robust, modular Node.js library for verifying email addresses. It performs multi-stage verification including normalization, syntax validation, typo detection, DNS (MX) lookups, and SMTP handshake verification.

## Features

- **Normalization:** Cleans input (removes invisible characters, internal spaces, and trims whitespace).
- **Syntax Validation:** RFC-compliant regex checks and edge-case handling (consecutive dots, length limits).
- **Typo Detection:** Suggests corrections for common domain typos (e.g., `gnail.com` -> `gmail.com`).
- **DNS Verifier:** Conclusive MX record checking.
- **SMTP Verifier:** Communicates with mail servers to check for mailbox existence.

## Installation

```bash
npm install email_verfication_module
```

## Usage

### Basic Example (Async/Await)

```javascript
/*
  Note: Ensure your environment has Port 25 outbound open.
  See "Port 25 Blockage" section below.
*/
import { verifyEmail } from 'email_verfication_module';

async function check() {
  // Optional: Pass custom DNS servers if your environment has DNS issues
  const options = {
    dnsServers: ['8.8.8.8', '8.8.4.4'] 
  };
  
  const result = await verifyEmail("test@gmail.com", options);
  
  if (result.result === 'deliverable') {
    console.log("Email is valid and mailbox exists!");
  } else if (result.result === 'undeliverable') {
    console.log("Email is invalid:", result.subresult);
  } else {
    console.log("Could not determine:", result.error || result.subresult);
  }

  // Full result object structure
  console.log(result);
}

check();
```

### Result Object Structure

The module returns a structured JSON object:

```json
{
  "email": "normalized@domain.com",   // Cleaned email used for check
  "original": " RAW@domain.com ",     // Your original input
  "result": "deliverable",           // deliverable, undeliverable, or unknown
  "resultcode": 1,                   // 1 (Valid), 3 (Unknown), 6 (Invalid)
  "subresult": null,                 // Specific reason (e.g., "mailbox_not_found")
  "domain": "domain.com",
  "mxRecords": ["..."],
  "normalized": true,                // True if input was cleaned
  "executiontime": 0.45,             // Time in seconds
  "timestamp": "..."
}
```

## Important Limitations

### Port 25 Blockage
**CRITICAL:** This module uses Port 25 for SMTP verification. Most residential ISP routers and cloud providers (AWS, Google Cloud, Azure, DigitalOcean) **block outbound traffic on Port 25** by default to prevent spam.
- If you see `connection_timeout` or `ECONNREFUSED` on all valid emails, your port 25 is likely blocked.
- **Workaround:** Testing often works via mobile hotspots as some cellular carriers do not block this port.

### Where This Package Is Most Useful
Despite common ISP blocks, this package is designed for environments where Port 25 is open, such as:
- **Dedicated Servers:** Most bare-metal hosting providers allow SMTP traffic.
- **VPS with Unblocked Ports:** Many providers (like Linode or Vultr) will unblock Port 25 upon request for legitimate use cases.
- **Self-Hosted Infrastructure:** Corporate or private data centers often have fewer outbound restrictions.
- **Internal Company Networks:** Useful for verifying internal employee or client lists within a secured network.
- **Local Development:** When using a development environment or VPN that permits SMTP traffic.

### Probabilistic Results (Greylisting)
SMTP verification is **probabilistic**, not 100% definitive.
- **Greylisting:** Some mail servers will temporarily reject (450/451) unknown senders.
- **False Positives:** Some domains (like Yahoo) use "Catch-all" configurations where every email appears valid.
- **Result Codes:** Always check the `resultcode` and `subresult` to understand the confidence level.

## Testing

This project uses Jest for unit testing and mocking.
```bash
npm test
```

## License

MIT
