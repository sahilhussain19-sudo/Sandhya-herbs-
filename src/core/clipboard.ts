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
  return `Sandhya Herbs Physiotherapy & Ayurvedic Wellness Centre ke saath judhein! Apne dard ka natural ilaj karwayein aur har physiotherapy session aur herbal product order par seedha Rupee (₹) commission kamayein. Mere referral code ${memberCode} ke saath join karne ke liye link kholein: ${referralUrl}`;
}
