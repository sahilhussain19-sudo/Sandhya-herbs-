export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  if (typeof document === 'undefined') return false;
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export function buildReferralInviteText(memberCode: string, referralUrl: string): string {
  return `Join Sandhya Herbs Health & Wellness Centre! Experience natural physiotherapy and Ayurvedic care while earning direct Rupee (₹) rewards on therapy sessions and herbal products. Use my referral code ${memberCode} to sign up: ${referralUrl}`;
}
