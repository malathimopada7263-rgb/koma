import React from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Lock,
  MapPin,
  QrCode,
  ShieldCheck,
  X,
} from 'lucide-react';
import { distanceBetweenZonesKm, getZoneById } from '../data/locations';
import { ClaimRecord, LostFoundItem, MatchSuggestion } from '../types/claimCheck';
import {
  formatDateTime,
  formatShortDate,
  statusLabel,
} from '../utils/format';
import { ItemVisual } from './ItemVisual';
import { QrCodeDisplay } from './QrCodeDisplay';

interface ItemDetailModalProps {
  item: LostFoundItem;
  claims: ClaimRecord[];
  matches: MatchSuggestion[];
  activeUserId: string;
  viewerZoneId: string;
  onClose: () => void;
  onOpenClaim: (foundItem: LostFoundItem, linkedLostItemId?: string) => void;
  onSelectItem: (item: LostFoundItem) => void;
  onGoToReview: () => void;
}

export const ItemDetailModal: React.FC<ItemDetailModalProps> = ({
  item,
  claims,
  matches,
  activeUserId,
  viewerZoneId,
  onClose,
  onOpenClaim,
  onSelectItem,
  onGoToReview,
}) => {
  const isOwner = item.reporterId === activeUserId;
  const zone = getZoneById(item.locationZoneId);
  const distanceKm = distanceBetweenZonesKm(viewerZoneId, item.locationZoneId);
  const itemClaims = claims.filter((c) => c.itemId === item.id);
  const myClaim = itemClaims.find((c) => c.claimantId === activeUserId);
  const isApprovedClaimant =
    myClaim?.status === 'approved' || myClaim?.status === 'closed';
  const activeReviewCount = itemClaims.filter(
    (c) => c.status === 'pending' || c.status === 'info_requested'
  ).length;

  const canSubmitClaim =
    item.type === 'found' &&
    !isOwner &&
    !myClaim &&
    item.status !== 'closed' &&
    item.status !== 'approved';

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/45 backdrop-blur-[2px] flex items-start justify-center overflow-y-auto p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl bg-white border border-line rounded-xl shadow-lg my-6 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-line flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs">
            <span
              className={`font-semibold ${
                item.type === 'found' ? 'text-accent' : 'text-slate-info'
              }`}
            >
              {item.type === 'found' ? 'Found item' : 'Lost report'}
            </span>
            <span className="text-ink-muted" aria-hidden="true">
              ·
            </span>
            <span className="text-ink-muted">{item.category}</span>
            <span className="text-ink-muted" aria-hidden="true">
              ·
            </span>
            <span className="font-medium text-ink">{statusLabel(item.status)}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close item details"
            className="w-8 h-8 rounded-md flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface-subtle cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-line">
          {/* Left media column */}
          <div className="md:col-span-5 bg-surface-subtle">
            <ItemVisual
              imageUrl={item.imageUrl}
              title={item.title}
              category={item.category}
              blurPublic={item.blurPublicImage}
              isOwner={isOwner || isApprovedClaimant}
              aspectClass="aspect-[4/3] md:aspect-[4/4]"
            />
            <div className="p-5 space-y-3 text-xs bg-white border-t border-line">
              <div className="flex items-start gap-2">
                <MapPin className="w-3.5 h-3.5 text-ink-muted mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-medium text-ink">{zone.name}</p>
                  <p className="text-ink-muted">
                    {zone.area} ·{' '}
                    <span className="tabular-nums">
                      {distanceKm === 0 ? 'Same zone as you' : `${distanceKm.toFixed(1)} km away`}
                    </span>
                  </p>
                </div>
              </div>
              <dl className="grid grid-cols-2 gap-3 pt-2 border-t border-line">
                <div>
                  <dt className="text-ink-muted">Color</dt>
                  <dd className="text-ink font-medium mt-0.5">{item.color}</dd>
                </div>
                <div>
                  <dt className="text-ink-muted">
                    Date {item.type === 'found' ? 'found' : 'lost'}
                  </dt>
                  <dd className="text-ink font-medium mt-0.5 tabular-nums">
                    {formatShortDate(item.dateOccurred)}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-ink-muted">Reported by</dt>
                  <dd className="text-ink font-medium mt-0.5">
                    {isOwner ? `${item.reporterName} (you)` : item.reporterName}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Right content column */}
          <div className="md:col-span-7 p-6 space-y-6">
            <div>
              <h2
                id="detail-modal-title"
                className="font-display text-2xl font-semibold text-ink leading-snug"
              >
                {item.title}
              </h2>
              <p className="mt-2.5 text-sm text-ink-secondary leading-relaxed">
                {item.publicDescription}
              </p>
            </div>

            {/* Owner view vs. Public view strictly separated */}
            {isOwner ? (
              <div className="p-4 bg-canvas border border-line rounded-lg space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                    <Lock className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                    Private verification vault (only you see this)
                  </span>
                  {item.privateVault.referenceNote && (
                    <span className="font-mono text-[11px] text-ink-muted">
                      {item.privateVault.referenceNote}
                    </span>
                  )}
                </div>

                <div className="space-y-2 text-xs">
                  <div>
                    <span className="text-ink-muted font-medium">Exact spot: </span>
                    <span className="text-ink">{item.privateVault.exactSpot}</span>
                  </div>
                  <div>
                    <span className="text-ink-muted font-medium">Hidden identifying notes: </span>
                    <span className="text-ink">{item.privateVault.hiddenIdentifyingDetails}</span>
                  </div>
                </div>

                {item.privateVault.questions.length > 0 && (
                  <div className="pt-2 border-t border-line space-y-2">
                    <p className="text-xs font-medium text-ink-muted">
                      Sealed verification questions &amp; expected answers
                    </p>
                    <ul className="space-y-2">
                      {item.privateVault.questions.map((q) => (
                        <li key={q.id} className="text-xs space-y-0.5">
                          <p className="text-ink">{q.prompt}</p>
                          <p className="font-mono text-[11px] text-accent">
                            Expected: {q.expectedAnswer}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {item.type === 'found' && (
                  <div className="pt-3 border-t border-line flex items-center justify-between gap-3">
                    <span className="text-xs text-ink-secondary tabular-nums">
                      {itemClaims.length}{' '}
                      {itemClaims.length === 1 ? 'claim submitted' : 'claims submitted'}
                      {activeReviewCount > 0 ? ` (${activeReviewCount} pending)` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onGoToReview();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-accent rounded-md hover:bg-accent-hover cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Open review queue
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            ) : item.type === 'found' ? (
              <div className="p-4 bg-canvas border border-line rounded-lg space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                  <Lock className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                  <span>Protected verification details hidden</span>
                </div>
                <p className="text-xs text-ink-secondary leading-relaxed">
                  Exact location, identifying marks, and{' '}
                  <strong className="font-medium text-ink">
                    {item.privateVault.questions.length} expected verification{' '}
                    {item.privateVault.questions.length === 1 ? 'answer' : 'answers'}
                  </strong>{' '}
                  are sealed from public view. Submit a claim to answer the verification prompts
                  privately.
                </p>
              </div>
            ) : null}

            {/* Claimant approved QR pass */}
            {myClaim?.status === 'approved' && myClaim.handoverCode && myClaim.handoverToken && (
              <div className="p-5 bg-accent-soft/45 border border-line rounded-lg space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-accent">
                  <QrCode className="w-4 h-4" aria-hidden="true" />
                  <span>Your claim is approved — present this pass at pickup</span>
                </div>
                <QrCodeDisplay
                  payload={myClaim.handoverToken}
                  handoverCode={myClaim.handoverCode}
                  itemTitle={item.title}
                  size={156}
                />
              </div>
            )}

            {/* Existing claimant status */}
            {myClaim && myClaim.status !== 'approved' && myClaim.status !== 'closed' && (
              <div className="p-4 bg-surface-subtle rounded-lg text-xs space-y-1">
                <p className="font-semibold text-ink">
                  Your claim status: {statusLabel(myClaim.status)}
                </p>
                {myClaim.finderNote && (
                  <p className="text-ink-secondary">Finder note: {myClaim.finderNote}</p>
                )}
              </div>
            )}

            {/* Handover Receipt (closed items) */}
            {item.status === 'closed' && item.receipt && (
              <div className="p-4 bg-accent-soft/45 border border-line rounded-lg space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-accent">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    Item returned &amp; closed
                  </span>
                  <span className="font-mono text-ink-muted tabular-nums">
                    Code {item.receipt.handoverCode}
                  </span>
                </div>
                <p className="text-ink-secondary">
                  Handed over by <strong className="text-ink">{item.receipt.handedOverBy}</strong>{' '}
                  to <strong className="text-ink">{item.receipt.receivedBy}</strong> at{' '}
                  {item.receipt.handoverLocation} on {formatDateTime(item.receipt.completedAt)}.
                </p>
              </div>
            )}

            {/* Primary CTA */}
            {canSubmitClaim && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => onOpenClaim(item)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-accent rounded-lg hover:bg-accent-hover transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  Submit ownership claim
                </button>
              </div>
            )}

            {/* Suggested Matches inside modal */}
            {matches.length > 0 && (
              <div className="pt-5 border-t border-line space-y-3">
                <h3 className="font-display text-sm font-semibold text-ink">
                  Suggested {item.type === 'found' ? 'lost' : 'found'} matches
                </h3>
                <div className="space-y-2.5">
                  {matches.slice(0, 3).map((m) => {
                    const other = item.type === 'found' ? m.lostItem : m.foundItem;
                    const otherZone = getZoneById(other.locationZoneId);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onSelectItem(other)}
                        className="w-full text-left p-3 rounded-lg border border-line hover:bg-canvas transition-colors flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-ink truncate">{other.title}</p>
                          <p className="text-[11px] text-ink-muted mt-0.5">
                            {otherZone.name} · {formatShortDate(other.dateOccurred)}
                          </p>
                        </div>
                        <span className="font-mono text-xs font-semibold text-accent tabular-nums shrink-0">
                          {m.score}% overlap
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
