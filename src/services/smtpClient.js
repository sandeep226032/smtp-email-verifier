/*
  Raw TCP socket communication with SMTP server.
  
  Why raw socket and not a library?
  We're not SENDING email — we're just knocking
  on the door and asking if someone lives there.
  Email libraries are built to send, not verify.

  Node's built-in 'net' module handles TCP sockets.

  IMPORTANT: Many cloud providers (AWS, Render, Railway)
  BLOCK port 25 outbound to prevent spam.
  This is a known limitation — document it in your README.
  For testing, run locally.
*/

import net from "net"

const SMTP_TIMEOUT = 10000 // 10 seconds max wait
const EHLO_DOMAIN = "verify-check.com" // what we identify as
const FROM_ADDRESS = "check@verify-check.com"

export async function checkSmtp(mxHost, emailToCheck) {

  return new Promise((resolve) => {

    let socket = null
    let step = "connecting"
    let responseBuffer = ""
    let resolved = false
    let timer = null

    function finish(result) {

      // Prevent double resolution
      if (resolved) return
      resolved = true

      clearTimeout(timer)

      // Always try to close connection cleanly
      try {

        if (socket && !socket.destroyed) {
          socket.write("QUIT\r\n")
          socket.destroy()
        }

      } catch (e) {
        /* ignore cleanup errors */
      }

      resolve(result)
    }

    // Timeout handler — if server takes too long
    timer = setTimeout(() => {

      finish({
        success: false,
        smtpCode: null,
        subresult: "connection_timeout",
        result: "unknown"
      })

    }, SMTP_TIMEOUT)

    // Create TCP connection to port 25
    socket = net.createConnection({
      host: mxHost,
      port: 25
    })

    socket.on("connect", () => {

      // Connected — wait for 220 greeting
      step = "connected"

    })

    socket.on("data", (data) => {

      responseBuffer += data.toString()

      // SMTP responses end with \r\n
      // Multi-line responses end with "CODE "
      // We wait for complete response

      if (!responseBuffer.includes("\r\n")) return

      const lines = responseBuffer
        .split("\r\n")
        .filter(Boolean)

      const lastLine = lines[lines.length - 1]

      /*
        Multi-line response not complete yet

        Example:
        250-ENHANCEDSTATUSCODES
        250 OK

        Final line contains:
        "250 " (space after code)
      */

      const codeMatch = lastLine.match(/^(\d{3}) /)

      if (!codeMatch) return

      const code = parseInt(codeMatch[1])

      // Clear buffer for next SMTP response
      responseBuffer = ""

      /*
        SMTP State Machine
      */

      // STEP 1 — Server greeting
      if (step === "connected") {

        if (code === 220) {

          step = "ehlo"

          socket.write(
            `EHLO ${EHLO_DOMAIN}\r\n`
          )

        } else {

          finish({
            success: false,
            smtpCode: code,
            subresult: "unexpected_greeting",
            result: "unknown"
          })
        }

      }

      // STEP 2 — EHLO accepted
      else if (step === "ehlo") {

        if (code === 250) {

          step = "mailfrom"

          socket.write(
            `MAIL FROM:<${FROM_ADDRESS}>\r\n`
          )

        } else {

          finish({
            success: false,
            smtpCode: code,
            subresult: "ehlo_rejected",
            result: "unknown"
          })
        }

      }

      // STEP 3 — MAIL FROM accepted
      else if (step === "mailfrom") {

        if (code === 250) {

          step = "rcptto"

          socket.write(
            `RCPT TO:<${emailToCheck}>\r\n`
          )

        } else {

          finish({
            success: false,
            smtpCode: code,
            subresult: "mailfrom_rejected",
            result: "unknown"
          })
        }

      }

      // STEP 4 — Actual mailbox verification
      else if (step === "rcptto") {

        /*
          THIS is the real verification result.
        */

        // Mailbox exists
        if (code === 250 || code === 251) {

          finish({
            success: true,
            smtpCode: 250,
            subresult: "mailbox_exists",
            result: "valid"
          })

        }

        // Mailbox does not exist
        else if (
          code === 550 ||
          code === 551 ||
          code === 553
        ) {

          finish({
            success: false,
            smtpCode: code,
            subresult: "mailbox_does_not_exist",
            result: "invalid"
          })

        }

        // Temporary server issue / greylisting
        else if (
          code === 450 ||
          code === 451 ||
          code === 452
        ) {

          finish({
            success: false,
            smtpCode: code,
            subresult: "greylisted",
            result: "unknown"
          })

        }

        // Unknown SMTP response
        else {

          finish({
            success: false,
            smtpCode: code,
            subresult: "unknown_smtp_response",
            result: "unknown"
          })
        }
      }
    })

    // Socket/network errors
    socket.on("error", (err) => {

      finish({
        success: false,
        smtpCode: null,
        subresult:
          err.code === "ECONNREFUSED"
            ? "connection_refused"
            : "connection_error",
        result: "unknown"
      })

    })

    // Connection closed unexpectedly
    socket.on("close", () => {

      if (!resolved) {

        finish({
          success: false,
          smtpCode: null,
          subresult: "connection_closed",
          result: "unknown"
        })
      }
    })
  })
}