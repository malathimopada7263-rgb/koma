const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'was', 'were',
  'are', 'has', 'had', 'not', 'but', 'you', 'your', 'our', 'their', 'near',
  'about', 'into', 'left', 'found', 'lost', 'item', 'one', 'some', 'very',
  'just', 'like', 'been', 'will', 'would', 'could', 'its', 'it', 'on', 'in',
  'at', 'to', 'of', 'a', 'an', 'is', 'or', 'my', 'me', 'i', 'by', 'as', 'be',
]);

export function tokenizeText(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}

export function formatShortDate(isoDate: string): string {
  const date = isoDate.length === 10 ? new Date(`${isoDate}T12:00:00`) : new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDateTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatRelativeTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 14) return `${days}d ago`;
  return formatShortDate(isoDate);
}

export function daysBetween(dateA: string, dateB: string): number {
  const a = new Date(dateA.length === 10 ? `${dateA}T12:00:00` : dateA).getTime();
  const b = new Date(dateB.length === 10 ? `${dateB}T12:00:00` : dateB).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 999;
  return Math.round(Math.abs(a - b) / (1000 * 60 * 60 * 24));
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function generateHandoverCode(): string {
  const digits = Math.floor(100000 + Math.random() * 900000).toString();
  return `${digits.slice(0, 3)}-${digits.slice(3)}`;
}

export function statusLabel(status: string): string {
  switch (status) {
    case 'open':
      return 'Open';
    case 'claim_pending':
      return 'Claim pending';
    case 'approved':
      return 'Handover ready';
    case 'closed':
      return 'Returned';
    case 'pending':
      return 'Pending review';
    case 'info_requested':
      return 'Info requested';
    case 'rejected':
      return 'Declined';
    default:
      return status;
  }
}

export function sanitizeCodeInput(value: string): string {
  return value.replace(/[^0-9]/g, '').slice(0, 6);
}
