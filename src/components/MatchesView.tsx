import React, { useMemo, useState } from 'react';
import { ArrowRight, Plus } from 'lucide-react';
import { getZoneById } from '../data/locations';
import { LostFoundItem, MatchSuggestion } from '../types/claimCheck';
import { formatShortDate } from '../utils/format';
import { ItemVisual } from './ItemVisual';

interface MatchesViewProps {
  matches: MatchSuggestion[];
  activeUserId: string;
  onSelectItem: (item: LostFoundItem) => void;
  onStartClaim: (foundItem: LostFoundItem, linkedLostItemId?: string) => void;
  onOpenReport: (type: 'found' | 'lost') => void;
}

export const MatchesView: React.FC<MatchesViewProps> = ({
  matches,
  activeUserId,
  onSelectItem,
  onStartClaim,
  onOpenReport,
}) => {
  const [scope, setScope] = useState<'all' | 'mine'>('all');

  const visibleMatches = useMemo(() => {
    if (scope === 'mine') {
      return matches.filter(
        (m) => m.foundItem.reporterId === activeUserId || m.lostItem.reporterId === activeUserId
      );
    }
    return matches;
  }, [matches, scope, activeUserId]);

  return (
    <div className="space-y-8">
      <section className="flex flex-col md:flex-row md:items-end md:justify-between gap-5 border-b border-line pb-6">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-semibold tracking-tight text-ink">
            Suggested item matches
          </h1>
          <p className="mt-2 text-[15px] text-ink-secondary leading-relaxed">
            Pairs are calculated solely from public fields—category, zone proximity, timeline,
            color, and shared wording. Private verification details are never exposed to matching.
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-surface-subtle rounded-lg self-start shrink-0">
          <button
            type="button"
            onClick={() => setScope('all')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              scope === 'all' ? 'bg-white text-ink shadow-xs' : 'text-ink-secondary hover:text-ink'
            }`}
          >
            All matches ({matches.length})
          </button>
          <button
            type="button"
            onClick={() => setScope('mine')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              scope === 'mine' ? 'bg-white text-ink shadow-xs' : 'text-ink-secondary hover:text-ink'
            }`}
          >
            Involving me
          </button>
        </div>
      </section>

      {visibleMatches.length === 0 ? (
        <div className="bg-white border border-line rounded-xl py-14 px-6 text-center">
          <h2 className="text-lg font-semibold text-ink">No match pairs right now</h2>
          <p className="mt-1.5 text-sm text-ink-secondary max-w-md mx-auto">
            {scope === 'mine'
              ? 'None of your open reports currently overlap with another open listing. Try viewing all matches or filing a lost report.'
              : 'Add a found or lost report and overlapping pairs will appear automatically.'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            {scope === 'mine' && (
              <button
                type="button"
                onClick={() => setScope('all')}
                className="px-4 py-2 text-xs font-medium text-ink bg-white border border-line rounded-lg hover:bg-surface-subtle cursor-pointer"
              >
                Show all matches
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenReport('lost')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-accent rounded-lg hover:bg-accent-hover cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Report an item
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {visibleMatches.map((match) => {
            const { foundItem, lostItem } = match;
            const foundZone = getZoneById(foundItem.locationZoneId);
            const lostZone = getZoneById(lostItem.locationZoneId);
            const isFoundOwner = foundItem.reporterId === activeUserId;
            const isLostOwner = lostItem.reporterId === activeUserId;
            const canClaim =
              !isFoundOwner && foundItem.status !== 'closed' && foundItem.status !== 'approved';

            return (
              <article
                key={match.id}
                className="bg-white border border-line rounded-xl overflow-hidden"
              >
                <div className="px-6 py-4 border-b border-line flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-xs">
                    <span className="font-mono font-semibold text-accent tabular-nums">
                      {match.score}% field overlap
                    </span>
                    <span className="text-ink-muted" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-ink-secondary tabular-nums">
                      {match.distanceKm === 0
                        ? `Same zone (${foundZone.name})`
                        : `${match.distanceKm.toFixed(1)} km apart`}
                    </span>
                    <span className="text-ink-muted" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-ink-secondary tabular-nums">
                      {match.dayDiff === 0
                        ? 'Same day'
                        : `${match.dayDiff} ${match.dayDiff === 1 ? 'day' : 'days'} apart`}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {canClaim && (
                      <button
                        type="button"
                        onClick={() =>
                          onStartClaim(foundItem, isLostOwner ? lostItem.id : undefined)
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-accent rounded-md hover:bg-accent-hover transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {isLostOwner ? 'Claim with my lost report' : 'Submit claim'}
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                    {isFoundOwner && (
                      <button
                        type="button"
                        onClick={() => onSelectItem(foundItem)}
                        className="px-3.5 py-1.5 text-xs font-medium text-ink bg-white border border-line rounded-md hover:bg-surface-subtle cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Open found item
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-line">
                  {/* Found side */}
                  <div
                    onClick={() => onSelectItem(foundItem)}
                    className="p-6 flex gap-4 cursor-pointer hover:bg-canvas/60 transition-colors"
                  >
                    <div className="w-24 sm:w-28 shrink-0 rounded-lg overflow-hidden border border-line self-start">
                      <ItemVisual
                        imageUrl={foundItem.imageUrl}
                        title={foundItem.title}
                        category={foundItem.category}
                        blurPublic={foundItem.blurPublicImage}
                        isOwner={isFoundOwner}
                        aspectClass="aspect-square"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-ink-muted">
                        <span className="font-semibold text-accent">Found</span> ·{' '}
                        {foundZone.name} · {formatShortDate(foundItem.dateOccurred)}
                      </p>
                      <h2 className="mt-1 font-display text-base font-semibold text-ink leading-snug">
                        {foundItem.title}
                      </h2>
                      <p className="mt-1 text-xs text-ink-secondary line-clamp-2 leading-relaxed">
                        {foundItem.publicDescription}
                      </p>
                      <p className="mt-2 text-xs text-ink-muted">
                        Reported by {isFoundOwner ? 'you' : foundItem.reporterName}
                      </p>
                    </div>
                  </div>

                  {/* Lost side */}
                  <div
                    onClick={() => onSelectItem(lostItem)}
                    className="p-6 flex gap-4 cursor-pointer hover:bg-canvas/60 transition-colors"
                  >
                    <div className="w-24 sm:w-28 shrink-0 rounded-lg overflow-hidden border border-line self-start">
                      <ItemVisual
                        imageUrl={lostItem.imageUrl}
                        title={lostItem.title}
                        category={lostItem.category}
                        aspectClass="aspect-square"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-ink-muted">
                        <span className="font-semibold text-slate-info">Lost</span> ·{' '}
                        {lostZone.name} · {formatShortDate(lostItem.dateOccurred)}
                      </p>
                      <h2 className="mt-1 font-display text-base font-semibold text-ink leading-snug">
                        {lostItem.title}
                      </h2>
                      <p className="mt-1 text-xs text-ink-secondary line-clamp-2 leading-relaxed">
                        {lostItem.publicDescription}
                      </p>
                      <p className="mt-2 text-xs text-ink-muted">
                        Reported by {isLostOwner ? 'you' : lostItem.reporterName}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Transparent factor breakdown */}
                <div className="px-6 py-4 bg-canvas/70 border-t border-line grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                  {match.factors.map((factor) => (
                    <div key={factor.label}>
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-medium text-ink">{factor.label}</span>
                        <span className="font-mono text-ink-muted tabular-nums">
                          {factor.points}/{factor.maxPoints}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-ink-muted leading-snug">
                        {factor.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
