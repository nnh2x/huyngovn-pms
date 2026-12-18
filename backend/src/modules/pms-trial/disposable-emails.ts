/** Common disposable / temporary mail domains (lowercase). */
const DISPOSABLE_DOMAINS = new Set([
  '10minutemail.com',
  'guerrillamail.com',
  'guerrillamail.de',
  'guerrillamail.net',
  'guerrillamail.org',
  'mailinator.com',
  'maildrop.cc',
  'tempmail.com',
  'temp-mail.org',
  'temp-mail.io',
  'throwawaymail.com',
  'yopmail.com',
  'sharklasers.com',
  'trashmail.com',
  'getnada.com',
  'dispostable.com',
  'fakeinbox.com',
  'mailnesia.com',
  'moakt.com',
  'emailondeck.com',
  'mintemail.com',
  'mytemp.email',
  'tmpmail.org',
  'tmpmail.net',
  'discard.email',
  'mailcatch.com',
  'spamgourmet.com',
  'mailnull.com',
  'tempail.com',
  'tempr.email',
  'discardmail.com',
  '0-mail.com',
  '33mail.com',
  'getairmail.com',
  'mailforspam.com',
  'trash-mail.com',
]);

export function isDisposableEmail(email: string): boolean {
  const domain = email.split('@')[1]?.toLowerCase().trim();
  if (!domain) return true;
  if (DISPOSABLE_DOMAINS.has(domain)) return true;
  // Block obvious temp subdomains of known providers
  for (const blocked of DISPOSABLE_DOMAINS) {
    if (domain.endsWith(`.${blocked}`)) return true;
  }
  return false;
}
