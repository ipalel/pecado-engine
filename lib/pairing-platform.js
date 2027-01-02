'use strict'

// Companion identity selection for pairing and reconnects.
// Personal WhatsApp uses the Android companion tuple ('Chrome', 'Android', '15').
// WhatsApp Business primaries require the SMB Android companion marker
// ('AndroidBusiness' normalized to SMB_ANDROID by the Baileys patch), plus
// webInfo and companion_platform_id Chrome (1) on the pairing node.

const PLATFORM_PERSONAL = 'personal'
const PLATFORM_BUSINESS = 'business'

const BUSINESS_VALUES = new Set([
  'business',
  'smb',
  'smba',
  'smbi',
  'smb_android',
  'androidbusiness',
  'android_business',
  'wa_business'
])

const PERSONAL_VALUES = new Set([
  'personal',
  'android',
  'wa',
  'regular'
])

function normalizePairingPlatform(value) {
  const key = String(value || '').trim().toLowerCase()
  if (!key) return null
  if (BUSINESS_VALUES.has(key)) return PLATFORM_BUSINESS
  if (PERSONAL_VALUES.has(key)) return PLATFORM_PERSONAL
  return null
}

function platformFromCreds(creds) {
  const raw = String(creds?.platform || '').trim().toLowerCase()
  if (!raw) return null
  if (raw.startsWith('smb') || raw.includes('business')) return PLATFORM_BUSINESS
  if (raw.includes('android')) return PLATFORM_PERSONAL
  return null
}

function configuredPairingPlatform(number, env = process.env) {
  const mapRaw = env?.PAIRING_PLATFORM_MAP
  if (mapRaw) {
    try {
      const map = JSON.parse(mapRaw)
      const mapped = normalizePairingPlatform(map?.[String(number)])
      if (mapped) return mapped
    } catch { }
  }
  const perNumber = normalizePairingPlatform(env?.[`PAIRING_PLATFORM_${number}`])
  if (perNumber) return perNumber
  return normalizePairingPlatform(env?.PAIRING_PLATFORM)
}

/**
 * Platform for a pairing request. Explicit request option > operator config
 * (env/map) > existing/leftover creds > quarantined creds for this number >
 * personal default.
 */
function resolvePairingPlatform(number, options = {}) {
  const env = options.env || process.env
  const explicit = normalizePairingPlatform(options.platform ?? options.requested)
  if (explicit) return explicit

  const configured = configuredPairingPlatform(number, env)
  if (configured) return configured

  const credsPlatform = platformFromCreds(options.creds)
    || platformFromCreds(options.session?.state?.creds)
  if (credsPlatform) return credsPlatform

  const quarantined = normalizePairingPlatform(options.quarantinedPlatform)
  if (quarantined) return quarantined

  return PLATFORM_PERSONAL
}

/**
 * Platform for an actual socket. Linked credentials already encode the
 * companion identity that paired them, so they take priority over env.
 */
function resolveSessionPlatform(number, options = {}, creds = null, env = process.env) {
  const explicit = normalizePairingPlatform(options.platform)
  if (explicit) return explicit
  const credsPlatform = platformFromCreds(creds)
  if (credsPlatform) return credsPlatform
  return configuredPairingPlatform(number, env) || PLATFORM_PERSONAL
}

function browsersForPlatform(platform, browsers = {}) {
  const androidPhone = typeof browsers.androidPhone === 'function'
    ? browsers.androidPhone('Chrome')
    : ['Chrome', 'Android', '15']
  if (normalizePairingPlatform(platform) === PLATFORM_BUSINESS) {
    return [androidPhone[0] || 'Chrome', 'AndroidBusiness', androidPhone[2] || '15']
  }
  return androidPhone
}

module.exports = {
  PLATFORM_PERSONAL,
  PLATFORM_BUSINESS,
  normalizePairingPlatform,
  platformFromCreds,
  configuredPairingPlatform,
  resolvePairingPlatform,
  resolveSessionPlatform,
  browsersForPlatform
}
