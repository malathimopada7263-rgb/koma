import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Flag,
  Lock,
  MessageSquare,
  QrCode,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { getZoneById } from '../data/locations';
import {
  ClaimRecord,
  FlagSeverity,
  LostFoundItem,
} from '../types/claimCheck';
import {
  formatDateTime,
  formatRelativeTime,
  sanitizeCodeInput,
  statusLabel,
} from '../utils/format';
import { getHighestSeverity } from '../utils/flagging';
import { ItemVisual } from './ItemVisual';
import { QrCodeDisplay } from './QrCodeDisplay';

interface ReviewQueueViewProps {
  items: LostFoundItem[];
  claims: ClaimRecord[];
  activeUserId: string;
  onApproveClaim: (claimId: string, finderNote: string) => void;
  onRejectClaim: (claimId: string, finderNote: string) => void;
  onRequestInfo: (claimId: string, finderNote: string) => void;
  onAddManualFlag: (claimId: string, reason: string, severity: FlagSeverity) => void;
  onCompleteHandover: (params: {
    claimId: string;
    itemId: string;
    handoverLocation: string;
    method: 'qr_scan' | 'manual_code';
    checklist: {
      itemInspected: boolean;
      codeVerified: boolean;
      safeLocationConfirmed: boolean;
    };
  }) => void;
  onSelectItem: (item: LostFoundItem) => void;
}

type QueueFilter = 'pending' | 'flagged' | 'handover' | 'all';

export const ReviewQueueView: React.FC<ReviewQueueViewProps> = ({
  items,
  claims,
  activeUserId,
  onApproveClaim,
  onRejectClaim,
  onRequestInfo,
  onAddManualFlag,
  onCompleteHandover,
  onSelectItem,
}) => {
  const [filter, setFilter] = useState<QueueFilter>('pending');
  const [actionNotes, setActionNotes] = useState<Record<string, string>>({});
  const [flagDrafts, setFlagDrafts] = useState<Record<string, { open: boolean; reason: string; severity: FlagSeverity }>>({});
  const [handoverDrafts, setHandoverDrafts] = useState<
    Record<
      string,
      {
        codeInput: string;
        location: string;
        itemInspected: boolean;
        safeLocationConfirmed: boolean;
        showQr: boolean;
      }
    >
  >({});

  const myFoundItemIds = useMemo(
    () =>
      new Set(
        items
          .filter((item) => item.reporterId === activeUserId && item.type === 'found')
          .map((item) => item.id)
      ),
    [items, activeUserId]
  );

  const myQueueClaims = useMemo(
    () =>
      claims
        .filter((claim) => myFoundItemIds.has(claim.itemId))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [claims, myFoundItemIds]
  );

  const counts = useMemo(() => {
    const pending = myQueueClaims.filter(
      (c) => c.status === 'pending' || c.status === 'info_requested'
    ).length;
    const flagged = myQueueClaims.filter(
      (c) => c.flags.length > 0 && c.status !== 'closed' && c.status !== 'rejected'
    ).length;
    const handover = myQueueClaims.filter((c) => c.status === 'approved').length;
    return { pending, flagged, handover, all: myQueueClaims.length };
  }, [myQueueClaims]);

  const filteredClaims = useMemo(() => {
    return myQueueClaims.filter((c) => {
      if (filter === 'pending') return c.status === 'pending' || c.status === 'info_requested';
      if (filter === 'flagged') {
        return c.flags.length > 0 && c.status !== 'closed' && c.status !== 'rejected';
      }
      if (filter === 'handover') return c.status === 'approved';
      return true;
    });
  }, [myQueueClaims, filter]);

  const getHandoverDraft = (claim: ClaimRecord, item: LostFoundItem) => {
    return (
      handoverDrafts[claim.id] || {
        codeInput: '',
        location: getZoneById(item.locationZoneId).suggestedHandoverSpot,
        itemInspected: false,
        safeLocationConfirmed: false,
        showQr: false,
      }
    );
  };

  const updateHandoverDraft = (
    claimId: string,
    item: LostFoundItem,
    patch: Partial<{
      codeInput: string;
      location: string;
      itemInspected: boolean;
      safeLocationConfirmed: boolean;
      showQr: boolean;
    }>
  ) => {
    setHandoverDrafts((prev) => {
      const current = prev[claimId] || {
        codeInput: '',
        location: getZoneById(item.locationZoneId).suggestedHandoverSpot,
        itemInspected: false,
        safeLocationConfirmed: false,
        showQr: false,
      };
      return { ...prev, [claimId]: { ...current, ...patch } };
    });
  };

  return (
    <div className="space-y-8">
      <section className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5 border-b border-line pb-6">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-semibold tracking-tight text-ink">
            Finder review queue
          </h1>
          <p className="mt-2 text-[15px] text-ink-secondary leading-relaxed">
            Compare submitted answers against your sealed verification vault, inspect suspicious
            claim flags, approve verified owners, and confirm QR handovers to close items.
          </p>
        </div>

        <div className="inline-flex flex-wrap items-center p-1 bg-surface-subtle rounded-lg self-start shrink-0">
          {(
            [
              { id: 'pending', label: `Needs review (${counts.pending})` },
              { id: 'flagged', label: `Flagged (${counts.flagged})` },
              { id: 'handover', label: `Handover (${counts.handover})` },
              { id: 'all', label: `All (${counts.all})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'bg-white text-ink shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {myFoundItemIds.size === 0 ? (
        <div className="bg-white border border-line rounded-xl py-16 px-6 text-center">
          <h2 className="text-lg font-semibold text-ink">No found items posted by your profile</h2>
          <p className="mt-1.5 text-sm text-ink-secondary max-w-md mx-auto">
            Switch to a profile with active found reports (like Maya Chen) or report a found item
            to review incoming ownership claims here.
          </p>
        </div>
      ) : filteredClaims.length === 0 ? (
        <div className="bg-white border border-line rounded-xl py-14 px-6 text-center">
          <h2 className="text-lg font-semibold text-ink">Nothing in this queue view</h2>
          <p className="mt-1.5 text-sm text-ink-secondary">
            {filter === 'pending'
              ? 'All incoming claims on your found items have been reviewed.'
              : filter === 'flagged'
                ? 'No open suspicious claims require attention right now.'
                : filter === 'handover'
                  ? 'No approved handovers are waiting for pickup.'
                  : 'No claims have been submitted to your found items yet.'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {filteredClaims.map((claim) => {
            const item = items.find((i) => i.id === claim.itemId);
            if (!item) return null;

            const highestSeverity = getHighestSeverity(claim.flags);
            const noteValue = actionNotes[claim.id] ?? '';
            const flagDraft = flagDrafts[claim.id] || {
              open: false,
              reason: '',
              severity: 'medium' as FlagSeverity,
            };
            const linkedLost = claim.linkedLostItemId
              ? items.find((i) => i.id === claim.linkedLostItemId)
              : undefined;

            const hDraft = getHandoverDraft(claim, item);
            const expectedDigits = (claim.handoverCode || '').replace(/[^0-9]/g, '');
            const enteredRaw = hDraft.codeInput.trim();
            const enteredDigits = sanitizeCodeInput(enteredRaw);
            const isQrTokenMatch =
              Boolean(claim.handoverToken) && enteredRaw === claim.handoverToken;
            const isCodeMatch =
              isQrTokenMatch ||
              (expectedDigits.length === 6 && enteredDigits === expectedDigits);
            const canClose =
              isCodeMatch && hDraft.itemInspected && hDraft.safeLocationConfirmed;

            return (
              <article
                key={claim.id}
                className="bg-white border border-line rounded-xl overflow-hidden"
              >
                {/* Header bar */}
                <div className="px-6 py-4 border-b border-line flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => onSelectItem(item)}
                      className="w-12 h-12 rounded-md overflow-hidden border border-line shrink-0 cursor-pointer"
                    >
                      <ItemVisual
                        imageUrl={item.imageUrl}
                        title={item.title}
                        category={item.category}
                        isOwner={true}
                        aspectClass="aspect-square"
                      />
                    </button>
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectItem(item)}
                        className="font-display text-base font-semibold text-ink hover:text-accent text-left truncate block cursor-pointer"
                      >
                        {item.title}
                      </button>
                      <p className="text-xs text-ink-muted flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                        <span>
                          Claim by <strong className="font-medium text-ink">{claim.claimantName}</strong>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatRelativeTime(claim.submittedAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-medium ${
                            claim.status === 'approved' || claim.status === 'closed'
                              ? 'text-accent'
                              : claim.status === 'rejected'
                                ? 'text-crimson-ink'
                                : 'text-amber-ink'
                          }`}
                        >
                          {statusLabel(claim.status)}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-5 shrink-0">
                    <div className="text-right">
                      <p className="text-[11px] text-ink-muted">Keyword overlap</p>
                      <p
                        className={`font-mono text-lg font-semibold tabular-nums ${
                          claim.alignmentScore >= 75
                            ? 'text-accent'
                            : claim.alignmentScore >= 45
                              ? 'text-amber-ink'
                              : 'text-crimson-ink'
                        }`}
                      >
                        {claim.alignmentScore}%
                      </p>
                    </div>
                  </div>
                </div>

                {/* Suspicious Claim Flags Banner (unboxed hairline separation) */}
                {claim.flags.length > 0 && (
                  <div
                    className={`px-6 py-3.5 border-b border-line ${
                      highestSeverity === 'high' ? 'bg-crimson-soft/45' : 'bg-amber-soft/45'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          highestSeverity === 'high' ? 'text-crimson-ink' : 'text-amber-ink'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="space-y-1.5 flex-1">
                        <p
                          className={`text-xs font-semibold ${
                            highestSeverity === 'high' ? 'text-crimson-ink' : 'text-amber-ink'
                          }`}
                        >
                          {claim.flags.length}{' '}
                          {claim.flags.length === 1 ? 'suspicious claim flag' : 'suspicious claim flags'}{' '}
                          detected
                        </p>
                        <ul className="space-y-1">
                          {claim.flags.map((flag) => (
                            <li
                              key={flag.id}
                              className="text-xs text-ink-secondary leading-relaxed"
                            >
                              <strong className="font-medium text-ink">
                                {flag.label}
                                {flag.source === 'manual' ? ' (flagged by you)' : ''}:
                              </strong>{' '}
                              {flag.reason}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}

                {/* Sealed Comparison Table */}
                <div className="px-6 py-5">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-ink-muted mb-3">
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Private verification comparison (visible only to you)</span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-line text-xs text-ink-muted">
                          <th className="py-2 pr-4 font-medium w-[34%]">Question</th>
                          <th className="py-2 pr-4 font-medium w-[35%]">Claimant answer</th>
                          <th className="py-2 font-medium w-[31%]">Your sealed answer</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line text-sm">
                        {claim.answers.map((ans) => {
                          const q = item.privateVault.questions.find(
                            (itemQ) => itemQ.id === ans.questionId
                          );
                          return (
                            <tr key={ans.questionId} className="align-top">
                              <td className="py-3 pr-4 text-ink-secondary text-xs leading-relaxed">
                                {ans.questionPrompt}
                                {q?.sensitivity === 'high' && (
                                  <span className="block mt-0.5 text-[11px] font-medium text-ink-muted">
                                    High sensitivity
                                  </span>
                                )}
                              </td>
                              <td className="py-3 pr-4 text-ink font-medium leading-relaxed">
                                {ans.answer}
                              </td>
                              <td className="py-3 text-ink-secondary font-mono text-xs leading-relaxed">
                                {q?.expectedAnswer || '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Additional context row */}
                  <div className="mt-4 pt-4 border-t border-line grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div>
                      <p className="text-ink-muted font-medium">Claimant proof &amp; notes</p>
                      <p className="mt-1 text-ink-secondary leading-relaxed">
                        {claim.proofNote || 'No additional notes provided.'}
                      </p>
                      {linkedLost && (
                        <button
                          type="button"
                          onClick={() => onSelectItem(linkedLost)}
                          className="mt-1.5 text-accent font-medium hover:underline cursor-pointer"
                        >
                          Linked lost report: {linkedLost.title}
                        </button>
                      )}
                      {claim.proofImageUrl && (
                        <div className="mt-2.5">
                          <img
                            src={claim.proofImageUrl}
                            alt="Uploaded ownership proof"
                            className="w-40 h-28 object-cover rounded-md border border-line"
                          />
                        </div>
                      )}
                    </div>
                    <div>
                      <p className="text-ink-muted font-medium">Preferred pickup &amp; vault note</p>
                      <p className="mt-1 text-ink-secondary">
                        Pickup window: {claim.preferredHandoverTime || 'Flexible'}
                      </p>
                      <p className="mt-1 text-ink-muted">
                        Hidden vault note: {item.privateVault.hiddenIdentifyingDetails}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Review Actions (Pending / Info Requested) */}
                {(claim.status === 'pending' || claim.status === 'info_requested') && (
                  <div className="px-6 py-4 bg-canvas/70 border-t border-line space-y-3.5">
                    <div>
                      <label
                        htmlFor={`note-${claim.id}`}
                        className="block text-xs font-medium text-ink-secondary mb-1.5"
                      >
                        Message to claimant (optional for approval/decline; required to request info)
                      </label>
                      <input
                        id={`note-${claim.id}`}
                        type="text"
                        value={noteValue}
                        onChange={(e) =>
                          setActionNotes((prev) => ({ ...prev, [claim.id]: e.target.value }))
                        }
                        placeholder="e.g., Matches our sealed notes — please meet at the front desk at 4 PM."
                        className="w-full h-9 px-3 bg-white border border-line rounded-md text-xs text-ink placeholder:text-ink-muted"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onApproveClaim(claim.id, noteValue.trim());
                            setActionNotes((prev) => ({ ...prev, [claim.id]: '' }));
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-accent rounded-md hover:bg-accent-hover transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          Approve &amp; issue QR pass
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (!noteValue.trim()) return;
                            onRequestInfo(claim.id, noteValue.trim());
                            setActionNotes((prev) => ({ ...prev, [claim.id]: '' }));
                          }}
                          disabled={!noteValue.trim()}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-ink bg-white border border-line rounded-md hover:bg-surface-subtle disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                          Request info
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            onRejectClaim(claim.id, noteValue.trim());
                            setActionNotes((prev) => ({ ...prev, [claim.id]: '' }));
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-crimson-ink bg-white border border-line rounded-md hover:bg-crimson-soft/50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          Decline
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setFlagDrafts((prev) => ({
                            ...prev,
                            [claim.id]: { ...flagDraft, open: !flagDraft.open },
                          }))
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-ink hover:underline cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                        Flag as suspicious
                      </button>
                    </div>

                    {flagDraft.open && (
                      <div className="pt-3 border-t border-line flex flex-col sm:flex-row sm:items-center gap-2.5">
                        <input
                          type="text"
                          value={flagDraft.reason}
                          onChange={(e) =>
                            setFlagDrafts((prev) => ({
                              ...prev,
                              [claim.id]: { ...flagDraft, reason: e.target.value },
                            }))
                          }
                          placeholder="Reason for suspicious flag (e.g., inconsistent receipt or mark)"
                          className="flex-1 h-9 px-3 bg-white border border-line rounded-md text-xs text-ink"
                        />
                        <select
                          aria-label="Flag severity"
                          value={flagDraft.severity}
                          onChange={(e) =>
                            setFlagDrafts((prev) => ({
                              ...prev,
                              [claim.id]: {
                                ...flagDraft,
                                severity: e.target.value as FlagSeverity,
                              },
                            }))
                          }
                          className="h-9 px-2.5 bg-white border border-line rounded-md text-xs text-ink"
                        >
                          <option value="medium">Medium risk</option>
                          <option value="high">High risk</option>
                        </select>
                        <button
                          type="button"
                          disabled={!flagDraft.reason.trim()}
                          onClick={() => {
                            onAddManualFlag(
                              claim.id,
                              flagDraft.reason.trim(),
                              flagDraft.severity
                            );
                            setFlagDrafts((prev) => ({
                              ...prev,
                              [claim.id]: { open: false, reason: '', severity: 'medium' },
                            }));
                          }}
                          className="h-9 px-3.5 text-xs font-medium text-white bg-amber-ink rounded-md hover:opacity-90 disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Save flag
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Approved: QR Handover Verification & Closure */}
                {claim.status === 'approved' && claim.handoverCode && claim.handoverToken && (
                  <div className="px-6 py-5 bg-accent-soft/40 border-t border-line">
                    <div className="flex flex-col lg:flex-row gap-8">
                      <div className="flex-1 space-y-4">
                        <div>
                          <h3 className="font-display text-base font-semibold text-ink">
                            Confirm handover &amp; close item
                          </h3>
                          <p className="mt-1 text-xs text-ink-secondary leading-relaxed">
                            Ask <strong className="font-medium text-ink">{claim.claimantName}</strong>{' '}
                            to show their approved QR pickup pass, then enter the 6-digit code or
                            paste the scanned QR payload below.
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <div>
                            <label
                              htmlFor={`code-${claim.id}`}
                              className="block text-xs font-medium text-ink mb-1"
                            >
                              Handover code or QR payload
                            </label>
                            <input
                              id={`code-${claim.id}`}
                              type="text"
                              value={hDraft.codeInput}
                              onChange={(e) =>
                                updateHandoverDraft(claim.id, item, {
                                  codeInput: e.target.value,
                                })
                              }
                              placeholder="Enter 6-digit PIN (e.g. 482-917)"
                              className="w-full h-10 px-3 bg-white border border-line rounded-md font-mono text-sm text-ink placeholder:font-sans placeholder:text-xs placeholder:text-ink-muted tabular-nums"
                            />
                            {hDraft.codeInput.trim() && (
                              <p
                                className={`mt-1 text-xs font-medium ${
                                  isCodeMatch ? 'text-accent' : 'text-crimson-ink'
                                }`}
                              >
                                {isCodeMatch
                                  ? isQrTokenMatch
                                    ? 'QR handover token verified.'
                                    : '6-digit handover code matched.'
                                  : 'Code does not match the approved pass.'}
                              </p>
                            )}
                          </div>

                          <div>
                            <label
                              htmlFor={`loc-${claim.id}`}
                              className="block text-xs font-medium text-ink mb-1"
                            >
                              Handover location
                            </label>
                            <input
                              id={`loc-${claim.id}`}
                              type="text"
                              value={hDraft.location}
                              onChange={(e) =>
                                updateHandoverDraft(claim.id, item, {
                                  location: e.target.value,
                                })
                              }
                              className="w-full h-10 px-3 bg-white border border-line rounded-md text-xs text-ink"
                            />
                          </div>
                        </div>

                        <div className="space-y-2 pt-1">
                          <label className="flex items-center gap-2.5 text-xs text-ink cursor-pointer">
                            <input
                              type="checkbox"
                              checked={hDraft.itemInspected}
                              onChange={(e) =>
                                updateHandoverDraft(claim.id, item, {
                                  itemInspected: e.target.checked,
                                })
                              }
                              className="w-4 h-4 accent-accent rounded cursor-pointer"
                            />
                            <span>Recipient inspected the item and confirmed it is theirs</span>
                          </label>
                          <label className="flex items-center gap-2.5 text-xs text-ink cursor-pointer">
                            <input
                              type="checkbox"
                              checked={hDraft.safeLocationConfirmed}
                              onChange={(e) =>
                                updateHandoverDraft(claim.id, item, {
                                  safeLocationConfirmed: e.target.checked,
                                })
                              }
                              className="w-4 h-4 accent-accent rounded cursor-pointer"
                            />
                            <span>Physical handover completed at the desk/location above</span>
                          </label>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          <button
                            type="button"
                            disabled={!canClose}
                            onClick={() =>
                              onCompleteHandover({
                                claimId: claim.id,
                                itemId: item.id,
                                handoverLocation:
                                  hDraft.location.trim() ||
                                  getZoneById(item.locationZoneId).suggestedHandoverSpot,
                                method: isQrTokenMatch ? 'qr_scan' : 'manual_code',
                                checklist: {
                                  itemInspected: hDraft.itemInspected,
                                  codeVerified: isCodeMatch,
                                  safeLocationConfirmed: hDraft.safeLocationConfirmed,
                                },
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-accent rounded-md hover:bg-accent-hover disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Confirm handover &amp; close item
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              updateHandoverDraft(claim.id, item, {
                                showQr: !hDraft.showQr,
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-ink bg-white border border-line rounded-md hover:bg-surface-subtle cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                            {hDraft.showQr ? 'Hide pass preview' : 'Preview QR pass'}
                          </button>
                        </div>
                      </div>

                      {hDraft.showQr && (
                        <div className="lg:w-64 shrink-0 flex flex-col items-center lg:border-l lg:border-line lg:pl-6">
                          <QrCodeDisplay
                            payload={claim.handoverToken}
                            handoverCode={claim.handoverCode}
                            itemTitle={item.title}
                            size={152}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Closed receipt summary */}
                {claim.status === 'closed' && item.receipt && (
                  <div className="px-6 py-4 bg-canvas border-t border-line flex flex-wrap items-center justify-between gap-3 text-xs text-ink-secondary">
                    <span className="inline-flex items-center gap-1.5 font-medium text-accent">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Closed &amp; returned to {item.receipt.receivedBy}
                    </span>
                    <span className="font-mono text-ink-muted tabular-nums">
                      Code {item.receipt.handoverCode} · {item.receipt.handoverLocation} ·{' '}
                      {formatDateTime(item.receipt.completedAt)}
                    </span>
                  </div>
                )}

                {/* Declined note */}
                {claim.status === 'rejected' && claim.finderNote && (
                  <div className="px-6 py-3.5 bg-canvas border-t border-line text-xs text-ink-secondary">
                    <span className="font-medium text-ink">Decline note sent:</span>{' '}
                    {claim.finderNote}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
