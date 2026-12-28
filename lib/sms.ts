const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: token, TWILIO_FROM: from, TWILIO_VERIFY_SID: verifySid } = process.env;

export const usesVerify = Boolean(sid && token && verifySid);
export const canText = Boolean(sid && token && from);

async function twilio(url: string, body: Record<string, string>) {
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams(body),
    signal: AbortSignal.timeout(15_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Twilio ${res.status}: ${data.message ?? 'request failed'}`);
  return data;
}

/** Without Twilio set up, texts are printed to the server log so the app can still be tried out. */
export async function sendText(to: string, body: string) {
  if (!canText) return console.log(`[text to ${to}] ${body}`);
  await twilio(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    To: to,
    Body: body,
    ...(from!.startsWith('MG') ? { MessagingServiceSid: from! } : { From: from! }),
  });
}

export const startVerify = (to: string) =>
  twilio(`https://verify.twilio.com/v2/Services/${verifySid}/Verifications`, { To: to, Channel: 'sms' });

export async function checkVerify(to: string, code: string) {
  try {
    const r = await twilio(`https://verify.twilio.com/v2/Services/${verifySid}/VerificationCheck`, { To: to, Code: code });
    return r.status === 'approved';
  } catch (error) {
    console.error('[verify]', error);
    return false;
  }
}

/** US and Canada by default; anything typed with a leading + is kept as is. */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  if (input.trim().startsWith('+')) return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null;
  const ten = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
  return /^[2-9]\d{9}$/.test(ten) ? `+1${ten}` : null;
}
