/*
  Levenshtein distance = minimum edits to turn
  string A into string B.
  
  Edits = insert, delete, or replace one character.

  "gmial.com" → "gmail.com"
  g  m  i  a  l    = gmial
  g  m  a  i  l    = gmail
  swap a and i = 1 edit → distance = 1 → typo detected ✅

  We only check the DOMAIN part (after @).
  "user@gmial.com" → check "gmial.com" against known domains.
*/


import { KNOWN_DOMAINS } from "../utils/constants.js";

export function levenshteinDistance(a, b) {
  /*
    Classic dynamic programming solution.
    
    Builds a matrix where matrix[i][j] = 
    edit distance between a[0..i] and b[0..j]
    
    Example: "cat" vs "bat"
    Matrix fills left-to-right, top-to-bottom.
    Bottom-right cell = final distance.
  */
  const matrix = []

  // Initialize first row (0,1,2,3...)
  for (let i = 0; i <= b.length; i++) {
    matrix[i] = [i]
  }

  // Initialize first column (0,1,2,3...)
  for (let j = 0; j <= a.length; j++) {
    matrix[0][j] = j
  }

  // Fill the rest of the matrix
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        // Characters match — no edit needed
        matrix[i][j] = matrix[i - 1][j - 1]
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1, // replace
          matrix[i][j - 1] + 1,     // insert
          matrix[i - 1][j] + 1      // delete
        )
      }
    }
  }

  return matrix[b.length][a.length]
}

export function getDidYouMean(email) {
  /*
    Returns suggested correction or null.
    
    Only suggests if edit distance ≤ 2
    (assignment requirement).
    
    Distance 1 = one character wrong (gmial → gmail)
    Distance 2 = two characters wrong (yahooo → yahoo)
    Distance 3+ = too different, not a typo
  */
  if (!email || !email.includes("@")) return null

  const [localPart, domain] = email.split("@")

  if (!domain) return null

  let closestDomain = null
  let closestDistance = Infinity

  for (const knownDomain of KNOWN_DOMAINS) {
    const distance = levenshteinDistance(
      domain.toLowerCase(),
      knownDomain.toLowerCase()
    )

    if (distance < closestDistance) {
      closestDistance = distance
      closestDomain = knownDomain
    }
  }

  // Only suggest if within edit distance 2
  // Distance 0 = exact match = no typo
  if (closestDistance > 0 && closestDistance <= 2) {
    return `${localPart}@${closestDomain}`
  }

  return null
}

