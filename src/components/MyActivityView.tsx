import React, { useMemo, useState } from 'react';
import { CheckCircle2, Lock, Plus, QrCode } from 'lucide-react';
import { getZoneById } from '../data/locations';
import { ClaimRecord, LostFoundItem, UserProfile } from '../types/claimCheck';
import {
  formatDateTime,
  formatRelativeTime,
  formatShortDate,
  statusLabel,
} from '../utils/format';
import { ItemVisual } from './ItemVisual';
import { QrCodeDisplay } from './QrCodeDisplay';

interface MyActivityViewProps {
  items: LostFoundItem[];
  claims: ClaimRecord[];
  activeUser: UserProfile;
  onSelectItem: (item: LostFoundItem) => void;
  onOpenReport: (type?: 'found' | 'lost') => void;
  onGoToReview: () => void;
}

export const MyActivityView: React.FC<MyActivityViewProps> = ({
  items,
  claims,
  activeUser,
  onSelectItem,
  onOpenReport,
  onGoToReview,
}) => {
  const [expandedPassId, setExpandedPassId] = useState<string | null>(null);

  const myClaims = useMemo(
    () =>
      claims
        .filter((c) => c.claimantId === activeUser.id)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [claims, activeUser.id]
  );

  const myReports = useMemo(
    () =>
      items
        .filter((i) => i.reporterId === activeUser.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [items, activeUser.id]
  );

  const closedReceipts = useMemo(
    () =>
      items
        .filter(
          (i) =>
            i.status === 'closed' &&
            i.receipt &&
            (i.reporterId === activeUser.id ||
              claims.some(
                (c) => c.id === i.receipt?.claimId && c.claimantId === activeUser.id
              ))
        )
        .sort((a, b) =>
          (b.receipt?.completedAt || '').localeCompare(a.receipt?.completedAt || '')
        ),
    [items, claims, activeUser.id]
  );

  return (
    <div className="space-y-10">
      <section className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-line pb-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-ink">My activity</h1>
          <p className="mt-1.5 text-[15px] text-ink-secondary">
            Track claims you have submitted, manage your private reports, and access approved QR
            pickup passes for <strong className="font-medium text-ink">{activeUser.name}</strong>.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenReport('found')}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-accent rounded-lg hover:bg-accent-hover cursor-pointer self-start shrink-0 whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          New report
        </button>
      </section>

      {/* Section 1: Submitted Claims & QR Pickup Passes */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-xl font-semibold text-ink">Submitted claims</h2>
          <span className="text-xs text-ink-muted tabular-nums">{myClaims.length} total</span>
        </div>

        {myClaims.length === 0 ? (
          <div className="bg-white border border-line rounded-xl py-10 px-6 text-center text-sm text-ink-secondary">
            You have not submitted any ownership claims under {activeUser.name}. Browse open found
            items to submit a verified claim.
          </div>
        ) : (
          <div className="space-y-4">
            {myClaims.map((claim) => {
              const item = items.find((i) => i.id === claim.itemId);
              if (!item) return null;
              const zone = getZoneById(item.locationZoneId);
              const showPass =
                claim.status === 'approved' &&
                claim.handoverCode &&
                claim.handoverToken &&
                (expandedPassId === claim.id || myClaims.length === 1 || expandedPassId === null);

              return (
                <article
                  key={claim.id}
                  className="bg-white border border-line rounded-xl overflow-hidden"
                >
                  <div className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectItem(item)}
                        className="w-16 h-14 rounded-lg overflow-hidden border border-line shrink-0 cursor-pointer"
                      >
                        <ItemVisual
                          imageUrl={item.imageUrl}
                          title={item.title}
                          category={item.category}
                          blurPublic={item.blurPublicImage}
                          isOwner={claim.status === 'approved' || claim.status === 'closed'}
                          aspectClass="aspect-[4/3]"
                        />
                      </button>
                      <div className="min-w-0">
                        <p className="text-xs text-ink-muted">
                          <span
                            className={`font-semibold ${
                              claim.status === 'approved' || claim.status === 'closed'
                                ? 'text-accent'
                                : claim.status === 'rejected'
                                  ? 'text-crimson-ink'
                                  : 'text-amber-ink'
                            }`}
                          >
                            {statusLabel(claim.status)}
                          </span>
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          <span>{zone.name}</span>
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          <span>Updated {formatRelativeTime(claim.updatedAt)}</span>
                        </p>
                        <button
                          type="button"
                          onClick={() => onSelectItem(item)}
                          className="mt-1 font-display text-base font-semibold text-ink hover:text-accent text-left block cursor-pointer"
                        >
                          {item.title}
                        </button>
                        {claim.finderNote && (
                          <p className="mt-1 text-xs text-ink-secondary leading-relaxed">
                            Finder note: {claim.finderNote}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {claim.status === 'approved' && claim.handoverCode && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedPassId(showPass ? 'none' : claim.id)
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-accent rounded-md hover:bg-accent-hover cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                          {showPass ? 'Hide QR pass' : 'Show QR pass'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onSelectItem(item)}
                        className="px-3 py-2 text-xs font-medium text-ink bg-white border border-line rounded-md hover:bg-surface-subtle cursor-pointer whitespace-nowrap shrink-0"
                      >
                        View item
                      </button>
                    </div>
                  </div>

                  {showPass && claim.handoverCode && claim.handoverToken && (
                    <div className="px-6 py-6 bg-accent-soft/40 border-t border-line flex flex-col md:flex-row items-center gap-8">
                      <QrCodeDisplay
                        payload={claim.handoverToken}
                        handoverCode={claim.handoverCode}
                        itemTitle={item.title}
                        size={172}
                      />
                      <div className="flex-1 space-y-2 text-sm">
                        <h3 className="font-display text-lg font-semibold text-ink">
                          Approved pickup pass
                        </h3>
                        <p className="text-ink-secondary leading-relaxed max-w-lg">
                          Show this QR code or read the 6-digit handover code to{' '}
                          <strong className="font-medium text-ink">{item.reporterName}</strong>{' '}
                          when inspecting and collecting your item.
                        </p>
                        <dl className="pt-2 space-y-1 text-xs text-ink-secondary">
                          <div>
                            <dt className="inline text-ink-muted">Suggested spot: </dt>
                            <dd className="inline font-medium text-ink">
                              {zone.suggestedHandoverSpot}
                            </dd>
                          </div>
                          <div>
                            <dt className="inline text-ink-muted">Approved window: </dt>
                            <dd className="inline">{claim.preferredHandoverTime || 'Coordinate with finder'}</dd>
                          </div>
                        </dl>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 2: My Reported Items */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-xl font-semibold text-ink">My reported items</h2>
          <span className="text-xs text-ink-muted tabular-nums">{myReports.length} total</span>
        </div>

        {myReports.length === 0 ? (
          <div className="bg-white border border-line rounded-xl py-10 px-6 text-center text-sm text-ink-secondary">
            You have not reported any lost or found items yet.
          </div>
        ) : (
          <div className="bg-white border border-line rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-line text-xs text-ink-muted">
                  <th className="py-3 px-5 font-medium">Item</th>
                  <th className="py-3 px-4 font-medium">Type</th>
                  <th className="py-3 px-4 font-medium">Location</th>
                  <th className="py-3 px-4 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium">Vault</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-5 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-sm">
                {myReports.map((item) => {
                  const zone = getZoneById(item.locationZoneId);
                  const pendingCount = claims.filter(
                    (c) =>
                      c.itemId === item.id &&
                      (c.status === 'pending' || c.status === 'info_requested')
                  ).length;

                  return (
                    <tr
                      key={item.id}
                      onClick={() => onSelectItem(item)}
                      className="hover:bg-canvas/70 transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-5 font-medium text-ink min-w-[220px]">
                        {item.title}
                      </td>
                      <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                        <span
                          className={
                            item.type === 'found'
                              ? 'font-semibold text-accent'
                              : 'font-semibold text-slate-info'
                          }
                        >
                          {item.type === 'found' ? 'Found' : 'Lost'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-ink-secondary whitespace-nowrap">
                        {zone.name}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-ink-muted tabular-nums whitespace-nowrap">
                        {formatShortDate(item.dateOccurred)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-ink-muted whitespace-nowrap">
                        {item.type === 'found' ? (
                          <span className="inline-flex items-center gap-1">
                            <Lock className="w-3 h-3" aria-hidden="true" />
                            {item.privateVault.questions.length} checks
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-medium whitespace-nowrap">
                        <span
                          className={
                            item.status === 'closed' || item.status === 'approved'
                              ? 'text-accent'
                              : item.status === 'claim_pending'
                                ? 'text-amber-ink'
                                : 'text-ink-secondary'
                          }
                        >
                          {statusLabel(item.status)}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        {pendingCount > 0 ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onGoToReview();
                            }}
                            className="text-xs font-medium text-accent hover:underline cursor-pointer"
                          >
                            Review {pendingCount}
                          </button>
                        ) : (
                          <span className="text-xs font-medium text-ink-secondary">Open</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Section 3: Closed Handover Receipts */}
      {closedReceipts.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-xl font-semibold text-ink">
              Completed handover receipts
            </h2>
            <span className="text-xs text-ink-muted tabular-nums">
              {closedReceipts.length} archived
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {closedReceipts.map((item) => {
              const r = item.receipt!;
              return (
                <article
                  key={item.id}
                  onClick={() => onSelectItem(item)}
                  className="bg-white border border-line rounded-xl p-5 space-y-3 cursor-pointer hover:border-line-strong transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-accent">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Verified return
                    </span>
                    <span className="font-mono text-ink-muted tabular-nums">
                      Code {r.handoverCode}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-ink">{item.title}</h3>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs pt-2 border-t border-line">
                    <div>
                      <dt className="text-ink-muted">Finder</dt>
                      <dd className="text-ink font-medium mt-0.5">{r.handedOverBy}</dd>
                    </div>
                    <div>
                      <dt className="text-ink-muted">Verified owner</dt>
                      <dd className="text-ink font-medium mt-0.5">{r.receivedBy}</dd>
                    </div>
                    <div>
                      <dt className="text-ink-muted">Method</dt>
                      <dd className="text-ink mt-0.5">
                        {r.method === 'qr_scan' ? 'QR token verified' : '6-digit handover code'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-muted">Completed</dt>
                      <dd className="text-ink mt-0.5 tabular-nums">
                        {formatDateTime(r.completedAt)}
                      </dd>
                    </div>
                  </dl>
                  <p className="text-xs text-ink-muted">{r.handoverLocation}</p>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
