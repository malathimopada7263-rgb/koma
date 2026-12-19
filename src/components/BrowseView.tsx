import React, { useMemo, useState } from 'react';
import { Lock, MapPin, Plus, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import {
  distanceBetweenZonesKm,
  getZoneById,
  ITEM_CATEGORIES,
  LOCATION_ZONES,
} from '../data/locations';
import {
  ClaimRecord,
  ItemCategory,
  ItemStatus,
  ItemType,
  LostFoundItem,
} from '../types/claimCheck';
import { formatRelativeTime, statusLabel } from '../utils/format';
import { ItemVisual } from './ItemVisual';

interface BrowseViewProps {
  items: LostFoundItem[];
  claims: ClaimRecord[];
  activeUserId: string;
  viewerZoneId: string;
  onChangeViewerZone: (zoneId: string) => void;
  onSelectItem: (item: LostFoundItem) => void;
  onOpenReport: (initialType?: ItemType) => void;
}

export const BrowseView: React.FC<BrowseViewProps> = ({
  items,
  claims,
  activeUserId,
  viewerZoneId,
  onChangeViewerZone,
  onSelectItem,
  onOpenReport,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | ItemType>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ItemCategory>('all');
  const [zoneFilter, setZoneFilter] = useState<string>('all');
  const [maxDistanceKm, setMaxDistanceKm] = useState<string>('any');
  const [statusFilter, setStatusFilter] = useState<'active' | 'all' | ItemStatus>('active');
  const [sortBy, setSortBy] = useState<'recent' | 'nearest'>('recent');

  const viewerZone = getZoneById(viewerZoneId);

  const summary = useMemo(() => {
    const openFound = items.filter((i) => i.type === 'found' && i.status !== 'closed').length;
    const openLost = items.filter((i) => i.type === 'lost' && i.status !== 'closed').length;
    const returned = items.filter((i) => i.status === 'closed').length;
    const pendingVerify = claims.filter((c) => c.status === 'pending' || c.status === 'info_requested').length;
    return { openFound, openLost, returned, pendingVerify };
  }, [items, claims]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const distLimit = maxDistanceKm === 'any' ? Infinity : Number(maxDistanceKm);

    return items
      .map((item) => ({
        item,
        distanceKm: distanceBetweenZonesKm(viewerZoneId, item.locationZoneId),
      }))
      .filter(({ item, distanceKm }) => {
        if (typeFilter !== 'all' && item.type !== typeFilter) return false;
        if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
        if (zoneFilter !== 'all' && item.locationZoneId !== zoneFilter) return false;
        if (distanceKm > distLimit) return false;
        if (statusFilter === 'active' && item.status === 'closed') return false;
        if (statusFilter !== 'all' && statusFilter !== 'active' && item.status !== statusFilter) {
          return false;
        }
        if (q) {
          const zoneName = getZoneById(item.locationZoneId).name.toLowerCase();
          // Strict rule: public search NEVER searches privateVault!
          const hay =
            `${item.title} ${item.category} ${item.color} ${item.publicDescription} ${zoneName}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'nearest') {
          return a.distanceKm - b.distanceKm || b.item.createdAt.localeCompare(a.item.createdAt);
        }
        return b.item.createdAt.localeCompare(a.item.createdAt);
      });
  }, [
    items,
    viewerZoneId,
    searchQuery,
    typeFilter,
    categoryFilter,
    zoneFilter,
    maxDistanceKm,
    statusFilter,
    sortBy,
  ]);

  const hasFilters =
    searchQuery.trim() !== '' ||
    typeFilter !== 'all' ||
    categoryFilter !== 'all' ||
    zoneFilter !== 'all' ||
    maxDistanceKm !== 'any' ||
    statusFilter !== 'active';

  const resetFilters = () => {
    setSearchQuery('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setZoneFilter('all');
    setMaxDistanceKm('any');
    setStatusFilter('active');
    setSortBy('recent');
  };

  return (
    <div className="space-y-8">
      {/* Calm editorial page header + inline tabular summary */}
      <section className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 border-b border-line pb-7">
        <div className="max-w-2xl">
          <h1 className="text-3xl sm:text-[34px] font-semibold tracking-tight text-ink leading-tight">
            Verified lost and found, without public spoilers
          </h1>
          <p className="mt-2.5 text-[15px] text-ink-secondary leading-relaxed">
            Every report seals its identifying traits behind verification questions. Only the
            finder can inspect answers, review flags, and issue a QR handover pass.
          </p>
        </div>

        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-8 gap-y-4 shrink-0">
          <div>
            <dt className="text-xs text-ink-muted">Found active</dt>
            <dd className="mt-1 font-display text-2xl font-semibold text-ink tabular-nums">
              {summary.openFound}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">Lost active</dt>
            <dd className="mt-1 font-display text-2xl font-semibold text-ink tabular-nums">
              {summary.openLost}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">Claims in review</dt>
            <dd className="mt-1 font-display text-2xl font-semibold text-ink tabular-nums">
              {summary.pendingVerify}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">Returned</dt>
            <dd className="mt-1 font-display text-2xl font-semibold text-accent tabular-nums">
              {summary.returned}
            </dd>
          </div>
        </dl>
      </section>

      {/* Search & Location Filter Toolbar */}
      <section className="space-y-4" aria-label="Search and location filters">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search item type, color, or location (private details stay hidden)..."
              className="w-full h-10 pl-10 pr-4 bg-white border border-line rounded-lg text-sm text-ink placeholder:text-ink-muted focus:border-accent transition-colors"
            />
          </div>

          <div
            className="inline-flex items-center p-1 bg-surface-subtle rounded-lg shrink-0 self-start md:self-auto"
            role="group"
            aria-label="Report type filter"
          >
            {(['all', 'found', 'lost'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  typeFilter === t
                    ? 'bg-white text-ink shadow-xs'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {t === 'all' ? 'All items' : t === 'found' ? 'Found' : 'Lost'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-sm">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted mr-1">
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Filters</span>
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | ItemCategory)}
            className="h-9 px-3 bg-white border border-line rounded-md text-xs font-medium text-ink cursor-pointer"
          >
            <option value="all">All categories</option>
            {ITEM_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by location zone"
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value)}
            className="h-9 px-3 bg-white border border-line rounded-md text-xs font-medium text-ink cursor-pointer"
          >
            <option value="all">All locations</option>
            {LOCATION_ZONES.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by distance from your zone"
            value={maxDistanceKm}
            onChange={(e) => setMaxDistanceKm(e.target.value)}
            className="h-9 px-3 bg-white border border-line rounded-md text-xs font-medium text-ink cursor-pointer"
          >
            <option value="any">Any distance from {viewerZone.name}</option>
            <option value="0.01">Same zone (0 km)</option>
            <option value="0.8">Within 0.8 km</option>
            <option value="1.5">Within 1.5 km</option>
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'active' | 'all' | ItemStatus)}
            className="h-9 px-3 bg-white border border-line rounded-md text-xs font-medium text-ink cursor-pointer"
          >
            <option value="active">Active listings</option>
            <option value="all">All statuses (incl. returned)</option>
            <option value="open">Open only</option>
            <option value="claim_pending">Claim pending</option>
            <option value="approved">Handover ready</option>
            <option value="closed">Returned</option>
          </select>

          <select
            aria-label="Sort listings"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'recent' | 'nearest')}
            className="h-9 px-3 bg-white border border-line rounded-md text-xs font-medium text-ink cursor-pointer"
          >
            <option value="recent">Sort: Most recent</option>
            <option value="nearest">Sort: Nearest to me</option>
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 px-2.5 h-9 text-xs font-medium text-ink-secondary hover:text-ink cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset
            </button>
          )}
        </div>

        {/* Location quick selector */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-ink-muted">
          <span className="inline-flex items-center gap-1 font-medium text-ink-secondary">
            <MapPin className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
            Quick location:
          </span>
          <button
            type="button"
            onClick={() => setZoneFilter('all')}
            className={`cursor-pointer pb-0.5 border-b transition-colors whitespace-nowrap shrink-0 ${
              zoneFilter === 'all'
                ? 'border-ink text-ink font-medium'
                : 'border-transparent hover:text-ink'
            }`}
          >
            Everywhere
          </button>
          {LOCATION_ZONES.map((z) => (
            <button
              key={z.id}
              type="button"
              onClick={() => {
                setZoneFilter(z.id);
                onChangeViewerZone(z.id);
              }}
              className={`cursor-pointer pb-0.5 border-b transition-colors whitespace-nowrap shrink-0 ${
                zoneFilter === z.id
                  ? 'border-accent text-accent font-medium'
                  : 'border-transparent hover:text-ink'
              }`}
            >
              {z.name}
            </button>
          ))}
        </div>
      </section>

      {/* Results Grid */}
      {filteredItems.length === 0 ? (
        <div className="bg-white border border-line rounded-xl py-16 px-6 text-center">
          <h2 className="text-lg font-semibold text-ink">No matching listings found</h2>
          <p className="mt-1.5 text-sm text-ink-secondary max-w-md mx-auto">
            Try widening your location filter or clearing search terms. You can also submit a new
            report so automatic match suggestions notify you.
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 text-xs font-medium text-ink bg-white border border-line rounded-lg hover:bg-surface-subtle cursor-pointer"
              >
                Clear filters
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenReport('lost')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-accent rounded-lg hover:bg-accent-hover cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Report lost item
            </button>
          </div>
        </div>
      ) : (
        <section>
          <div className="flex items-center justify-between mb-4">
            <p className="text-xs text-ink-muted tabular-nums">
              Showing {filteredItems.length} {filteredItems.length === 1 ? 'listing' : 'listings'}
            </p>
            <p className="text-xs text-ink-muted hidden sm:block">
              Distances measured from {viewerZone.name}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredItems.map(({ item, distanceKm }) => {
              const zone = getZoneById(item.locationZoneId);
              const isOwner = item.reporterId === activeUserId;
              const itemClaims = claims.filter((c) => c.itemId === item.id);
              const activeClaimsCount = itemClaims.filter(
                (c) => c.status === 'pending' || c.status === 'info_requested'
              ).length;
              const myClaim = itemClaims.find((c) => c.claimantId === activeUserId);
              const questionCount = item.privateVault.questions.length;

              return (
                <article
                  key={item.id}
                  onClick={() => onSelectItem(item)}
                  className="group bg-white border border-line rounded-xl overflow-hidden flex flex-col cursor-pointer hover:border-line-strong transition-colors"
                >
                  <ItemVisual
                    imageUrl={item.imageUrl}
                    title={item.title}
                    category={item.category}
                    blurPublic={item.blurPublicImage}
                    isOwner={isOwner}
                    aspectClass="aspect-[4/3]"
                    className="border-b border-line"
                  />

                  <div className="p-5 flex-1 flex flex-col">
                    {/* Clean unboxed metadata kicker — zero pills */}
                    <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs">
                      <span
                        className={`font-semibold ${
                          item.type === 'found' ? 'text-accent' : 'text-slate-info'
                        }`}
                      >
                        {item.type === 'found' ? 'Found' : 'Lost'}
                      </span>
                      <span className="text-ink-muted" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-ink-muted">{item.category}</span>
                      <span className="text-ink-muted" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-ink-muted">{formatRelativeTime(item.createdAt)}</span>
                    </div>

                    <h2 className="mt-2 font-display text-[17px] font-semibold text-ink leading-snug group-hover:text-accent transition-colors">
                      {item.title}
                    </h2>

                    <p className="mt-1.5 text-sm text-ink-secondary line-clamp-2 leading-relaxed">
                      {item.publicDescription}
                    </p>

                    <div className="mt-4 pt-3.5 border-t border-line flex items-center justify-between gap-3 text-xs text-ink-muted mt-auto">
                      <span className="truncate">
                        {zone.name} ·{' '}
                        <span className="tabular-nums">
                          {distanceKm === 0 ? 'Same zone' : `${distanceKm.toFixed(1)} km`}
                        </span>
                      </span>
                      <span
                        className={`font-medium shrink-0 ${
                          item.status === 'closed'
                            ? 'text-accent'
                            : item.status === 'approved'
                              ? 'text-accent'
                              : item.status === 'claim_pending'
                                ? 'text-amber-ink'
                                : 'text-ink-secondary'
                        }`}
                      >
                        {statusLabel(item.status)}
                      </span>
                    </div>

                    {/* Subtle protection / ownership footer line */}
                    <div className="mt-2.5 flex items-center justify-between text-xs">
                      {item.type === 'found' ? (
                        <span className="inline-flex items-center gap-1 text-ink-muted">
                          <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>
                            {questionCount}{' '}
                            {questionCount === 1 ? 'check hidden' : 'checks hidden'}
                          </span>
                        </span>
                      ) : (
                        <span className="text-ink-muted">Posted by {item.reporterName}</span>
                      )}

                      {isOwner ? (
                        <span className="text-ink font-medium">
                          {activeClaimsCount > 0
                            ? `${activeClaimsCount} to review`
                            : 'Your report'}
                        </span>
                      ) : myClaim ? (
                        <span className="text-accent font-medium">
                          Claim: {statusLabel(myClaim.status)}
                        </span>
                      ) : item.type === 'found' && item.status !== 'closed' && item.status !== 'approved' ? (
                        <span className="text-accent font-medium group-hover:underline">
                          Verify &amp; claim
                        </span>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
