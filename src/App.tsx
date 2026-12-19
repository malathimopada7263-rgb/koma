import React, { useEffect, useMemo, useState } from 'react';
import { Check, MapPin, Plus, RotateCcw, User, UserPlus } from 'lucide-react';
import { BrowseView } from './components/BrowseView';
import { ClaimModal } from './components/ClaimModal';
import { ItemDetailModal } from './components/ItemDetailModal';
import { MatchesView } from './components/MatchesView';
import { MyActivityView } from './components/MyActivityView';
import { ReportItemModal } from './components/ReportItemModal';
import { ReviewQueueView } from './components/ReviewQueueView';
import { LOCATION_ZONES } from './data/locations';
import { INITIAL_APP_STATE } from './data/seedData';
import {
  ActiveTab,
  AppState,
  ClaimAnswer,
  ClaimRecord,
  FlagSeverity,
  ItemType,
  LostFoundItem,
  UserProfile,
} from './types/claimCheck';
import { evaluateSuspiciousFlags } from './utils/flagging';
import { generateHandoverCode, generateId } from './utils/format';
import { generateMatchSuggestions, getMatchesForItem } from './utils/matching';
import { clearAppState, loadAppState, saveAppState } from './utils/storage';

interface ToastState {
  message: string;
  tone: 'default' | 'warning';
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState(INITIAL_APP_STATE));
  const [activeTab, setActiveTab] = useState<ActiveTab>('browse');

  // Modals
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportInitialType, setReportInitialType] = useState<ItemType>('found');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [claimTarget, setClaimTarget] = useState<{
    foundItem: LostFoundItem;
    linkedLostItemId?: string;
  } | null>(null);

  // Add profile inline form
  const [addingProfile, setAddingProfile] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');

  // Inline toast
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    const ok = saveAppState(state);
    if (!ok) {
      showToast('Browser storage is full — remove large photos or reset sample data.', 'warning');
    }
  }, [state]);

  const showToast = (message: string, tone: 'default' | 'warning' = 'default') => {
    setToast({ message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3600);
  };

  const activeUser: UserProfile = useMemo(
    () =>
      state.profiles.find((p) => p.id === state.activeUserId) || state.profiles[0],
    [state.profiles, state.activeUserId]
  );

  const selectedItem = useMemo(
    () => (selectedItemId ? state.items.find((i) => i.id === selectedItemId) || null : null),
    [state.items, selectedItemId]
  );

  const matchSuggestions = useMemo(
    () => generateMatchSuggestions(state.items, 40),
    [state.items]
  );

  const selectedItemMatches = useMemo(
    () => (selectedItem ? getMatchesForItem(selectedItem, state.items, 35) : []),
    [selectedItem, state.items]
  );

  const userLostItems = useMemo(
    () =>
      state.items.filter(
        (i) => i.type === 'lost' && i.reporterId === activeUser.id && i.status !== 'closed'
      ),
    [state.items, activeUser.id]
  );

  const pendingReviewCount = useMemo(() => {
    const myFoundIds = new Set(
      state.items
        .filter((i) => i.type === 'found' && i.reporterId === activeUser.id)
        .map((i) => i.id)
    );
    return state.claims.filter(
      (c) =>
        myFoundIds.has(c.itemId) &&
        (c.status === 'pending' || c.status === 'info_requested' || c.status === 'approved')
    ).length;
  }, [state.items, state.claims, activeUser.id]);

  // Actions
  const handleOpenReport = (initialType: ItemType = 'found') => {
    setReportInitialType(initialType);
    setReportModalOpen(true);
  };

  const handleCreateItem = (newItem: LostFoundItem) => {
    setState((prev) => ({
      ...prev,
      items: [newItem, ...prev.items],
    }));
    setReportModalOpen(false);
    setSelectedItemId(newItem.id);
    showToast(
      newItem.type === 'found'
        ? 'Found report published with private details sealed.'
        : 'Lost report published — check Matches for overlapping found items.'
    );
  };

  const handleSubmitClaim = (payload: {
    itemId: string;
    linkedLostItemId?: string;
    answers: ClaimAnswer[];
    proofNote: string;
    proofImageUrl?: string;
    preferredHandoverTime: string;
  }) => {
    const targetItem = state.items.find((i) => i.id === payload.itemId);
    if (!targetItem) return;

    const linkedLostItem = payload.linkedLostItemId
      ? state.items.find((i) => i.id === payload.linkedLostItemId)
      : undefined;
    const submittedAt = new Date().toISOString();

    const { alignmentScore, flags } = evaluateSuspiciousFlags({
      item: targetItem,
      claimantId: activeUser.id,
      answers: payload.answers,
      proofNote: payload.proofNote,
      linkedLostItem,
      existingClaims: state.claims,
      submittedAt,
    });

    const newClaim: ClaimRecord = {
      id: generateId('claim'),
      itemId: targetItem.id,
      claimantId: activeUser.id,
      claimantName: activeUser.name,
      linkedLostItemId: payload.linkedLostItemId,
      submittedAt,
      updatedAt: submittedAt,
      status: 'pending',
      answers: payload.answers,
      proofNote: payload.proofNote,
      proofImageUrl: payload.proofImageUrl,
      preferredHandoverTime: payload.preferredHandoverTime,
      alignmentScore,
      flags,
    };

    setState((prev) => ({
      ...prev,
      claims: [newClaim, ...prev.claims],
      items: prev.items.map((item) =>
        item.id === targetItem.id && item.status === 'open'
          ? { ...item, status: 'claim_pending' }
          : item
      ),
    }));

    setClaimTarget(null);
    setSelectedItemId(null);
    setActiveTab('activity');
    showToast(
      `Claim submitted privately to ${targetItem.reporterName}. Switch profiles to review it.`
    );
  };

  const handleApproveClaim = (claimId: string, finderNote: string) => {
    const targetClaim = state.claims.find((c) => c.id === claimId);
    if (!targetClaim) return;

    const now = new Date().toISOString();
    const handoverCode = generateHandoverCode();
    const handoverToken = `CC-HANDOVER:${targetClaim.itemId}:${claimId}:${handoverCode}`;

    setState((prev) => ({
      ...prev,
      claims: prev.claims.map((c) => {
        if (c.id === claimId) {
          return {
            ...c,
            status: 'approved',
            finderNote: finderNote || 'Ownership verified. Present your QR pass at pickup.',
            handoverCode,
            handoverToken,
            approvedAt: now,
            updatedAt: now,
          };
        }
        if (
          c.itemId === targetClaim.itemId &&
          (c.status === 'pending' || c.status === 'info_requested')
        ) {
          return {
            ...c,
            status: 'rejected',
            finderNote: 'Another claimant completed verification for this item.',
            updatedAt: now,
          };
        }
        return c;
      }),
      items: prev.items.map((item) =>
        item.id === targetClaim.itemId
          ? { ...item, status: 'approved', approvedClaimId: claimId }
          : item
      ),
    }));

    showToast(`Claim approved — QR handover code ${handoverCode} issued.`);
  };

  const handleRejectClaim = (claimId: string, finderNote: string) => {
    const targetClaim = state.claims.find((c) => c.id === claimId);
    if (!targetClaim) return;
    const now = new Date().toISOString();

    setState((prev) => {
      const nextClaims = prev.claims.map((c) =>
        c.id === claimId
          ? {
              ...c,
              status: 'rejected' as const,
              finderNote:
                finderNote || 'Verification answers did not match our sealed records.',
              updatedAt: now,
            }
          : c
      );
      const stillPending = nextClaims.some(
        (c) =>
          c.itemId === targetClaim.itemId &&
          (c.status === 'pending' || c.status === 'info_requested' || c.status === 'approved')
      );
      return {
        ...prev,
        claims: nextClaims,
        items: prev.items.map((item) =>
          item.id === targetClaim.itemId && !stillPending && item.status !== 'closed'
            ? { ...item, status: 'open' }
            : item
        ),
      };
    });

    showToast('Claim declined.');
  };

  const handleRequestInfo = (claimId: string, finderNote: string) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      claims: prev.claims.map((c) =>
        c.id === claimId
          ? { ...c, status: 'info_requested', finderNote, updatedAt: now }
          : c
      ),
    }));
    showToast('Follow-up question sent to claimant.');
  };

  const handleAddManualFlag = (claimId: string, reason: string, severity: FlagSeverity) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      claims: prev.claims.map((c) =>
        c.id === claimId
          ? {
              ...c,
              updatedAt: now,
              flags: [
                {
                  id: generateId('flag'),
                  code: 'manual_review',
                  label: 'Manual review flag',
                  reason,
                  severity,
                  source: 'manual',
                  createdAt: now,
                },
                ...c.flags,
              ],
            }
          : c
      ),
    }));
    showToast('Suspicious claim flag saved.', 'warning');
  };

  const handleCompleteHandover = (params: {
    claimId: string;
    itemId: string;
    handoverLocation: string;
    method: 'qr_scan' | 'manual_code';
    checklist: {
      itemInspected: boolean;
      codeVerified: boolean;
      safeLocationConfirmed: boolean;
    };
  }) => {
    const claim = state.claims.find((c) => c.id === params.claimId);
    const item = state.items.find((i) => i.id === params.itemId);
    if (!claim || !item || !claim.handoverCode) return;

    const now = new Date().toISOString();

    setState((prev) => ({
      ...prev,
      claims: prev.claims.map((c) =>
        c.id === params.claimId ? { ...c, status: 'closed', updatedAt: now } : c
      ),
      items: prev.items.map((i) =>
        i.id === params.itemId
          ? {
              ...i,
              status: 'closed',
              receipt: {
                claimId: claim.id,
                itemId: item.id,
                handoverCode: claim.handoverCode!,
                handoverLocation: params.handoverLocation,
                handedOverBy: activeUser.name,
                receivedBy: claim.claimantName,
                completedAt: now,
                method: params.method,
                checklist: params.checklist,
              },
            }
          : i
      ),
    }));

    showToast(`Handover confirmed — "${item.title}" is now closed and archived.`);
  };

  const handleAddProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newProfileName.trim();
    if (!name) return;
    const initials = name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('');
    const profile: UserProfile = {
      id: generateId('user'),
      name,
      roleLabel: 'Community Member',
      initials: initials || 'CM',
      memberSince: new Date().toISOString().slice(0, 10),
    };
    setState((prev) => ({
      ...prev,
      profiles: [...prev.profiles, profile],
      activeUserId: profile.id,
    }));
    setNewProfileName('');
    setAddingProfile(false);
    showToast(`Switched to new profile: ${profile.name}`);
  };

  const handleResetDemo = () => {
    clearAppState();
    setState(INITIAL_APP_STATE);
    setSelectedItemId(null);
    setClaimTarget(null);
    setActiveTab('browse');
    showToast('Sample data restored.');
  };

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'browse', label: 'Browse' },
    { id: 'matches', label: `Matches (${matchSuggestions.length})` },
    { id: 'activity', label: 'My Activity' },
    {
      id: 'review',
      label: pendingReviewCount > 0 ? `Review Queue (${pendingReviewCount})` : 'Review Queue',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('browse')}
            className="font-display text-lg font-bold tracking-tight text-ink whitespace-nowrap shrink-0 cursor-pointer"
          >
            Claim Check
          </button>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium"
            aria-label="Primary navigation"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-accent text-ink'
                      : 'border-transparent text-ink-secondary hover:text-ink'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => handleOpenReport('found')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-accent rounded-lg hover:bg-accent-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Report Item
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Mobile navigation row (non-sticky to respect 15% mobile sticky cap) */}
        <nav
          className="md:hidden flex items-center gap-1 p-1 bg-surface-subtle rounded-lg overflow-x-auto"
          aria-label="Mobile navigation"
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === item.id
                  ? 'bg-white text-ink shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Quiet Workspace Context Toolbar (Profile perspective + Location zone + Reset) */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-line text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex items-center gap-2">
              <User className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
              <label htmlFor="profile-switch" className="text-ink-muted font-medium">
                Viewing as
              </label>
              <select
                id="profile-switch"
                value={state.activeUserId}
                onChange={(e) =>
                  setState((prev) => ({ ...prev, activeUserId: e.target.value }))
                }
                className="h-8 px-2.5 bg-white border border-line rounded-md text-xs font-medium text-ink cursor-pointer"
              >
                {state.profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {p.roleLabel}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setAddingProfile((v) => !v)}
                className="inline-flex items-center gap-1 h-8 px-2.5 text-xs font-medium text-ink-secondary hover:text-ink bg-white border border-line rounded-md cursor-pointer whitespace-nowrap shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                New profile
              </button>
            </div>

            {addingProfile && (
              <form onSubmit={handleAddProfile} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newProfileName}
                  onChange={(e) => setNewProfileName(e.target.value)}
                  placeholder="Full name"
                  aria-label="New profile name"
                  className="h-8 px-2.5 w-36 bg-white border border-line rounded-md text-xs text-ink"
                />
                <button
                  type="submit"
                  className="h-8 px-3 bg-accent text-white rounded-md text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
                >
                  Add
                </button>
              </form>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
              <label htmlFor="viewer-zone" className="text-ink-muted font-medium">
                Near
              </label>
              <select
                id="viewer-zone"
                value={state.viewerZoneId}
                onChange={(e) =>
                  setState((prev) => ({ ...prev, viewerZoneId: e.target.value }))
                }
                className="h-8 px-2.5 bg-white border border-line rounded-md text-xs font-medium text-ink cursor-pointer"
              >
                {LOCATION_ZONES.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1 text-xs text-ink-muted hover:text-ink cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset data
            </button>
          </div>
        </div>

        {/* Active View */}
        {activeTab === 'browse' && (
          <BrowseView
            items={state.items}
            claims={state.claims}
            activeUserId={activeUser.id}
            viewerZoneId={state.viewerZoneId}
            onChangeViewerZone={(zoneId) =>
              setState((prev) => ({ ...prev, viewerZoneId: zoneId }))
            }
            onSelectItem={(item) => setSelectedItemId(item.id)}
            onOpenReport={handleOpenReport}
          />
        )}

        {activeTab === 'matches' && (
          <MatchesView
            matches={matchSuggestions}
            activeUserId={activeUser.id}
            onSelectItem={(item) => setSelectedItemId(item.id)}
            onStartClaim={(foundItem, linkedLostItemId) =>
              setClaimTarget({ foundItem, linkedLostItemId })
            }
            onOpenReport={handleOpenReport}
          />
        )}

        {activeTab === 'activity' && (
          <MyActivityView
            items={state.items}
            claims={state.claims}
            activeUser={activeUser}
            onSelectItem={(item) => setSelectedItemId(item.id)}
            onOpenReport={handleOpenReport}
            onGoToReview={() => setActiveTab('review')}
          />
        )}

        {activeTab === 'review' && (
          <ReviewQueueView
            items={state.items}
            claims={state.claims}
            activeUserId={activeUser.id}
            onApproveClaim={handleApproveClaim}
            onRejectClaim={handleRejectClaim}
            onRequestInfo={handleRequestInfo}
            onAddManualFlag={handleAddManualFlag}
            onCompleteHandover={handleCompleteHandover}
            onSelectItem={(item) => setSelectedItemId(item.id)}
          />
        )}
      </main>

      <footer className="mt-16 border-t border-line bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-ink-muted">
          <p>
            <strong className="font-semibold text-ink">Claim Check</strong> — Verified lost and
            found stored locally in your browser.
          </p>
          <p>Switch profiles above to inspect both finder vaults and claimant pickup passes.</p>
        </div>
      </footer>

      {/* Modals */}
      {reportModalOpen && (
        <ReportItemModal
          initialType={reportInitialType}
          activeUser={activeUser}
          defaultZoneId={state.viewerZoneId}
          onClose={() => setReportModalOpen(false)}
          onCreateItem={handleCreateItem}
        />
      )}

      {selectedItem && (
        <ItemDetailModal
          item={selectedItem}
          claims={state.claims}
          matches={selectedItemMatches}
          activeUserId={activeUser.id}
          viewerZoneId={state.viewerZoneId}
          onClose={() => setSelectedItemId(null)}
          onOpenClaim={(foundItem, linkedLostItemId) =>
            setClaimTarget({ foundItem, linkedLostItemId })
          }
          onSelectItem={(item) => setSelectedItemId(item.id)}
          onGoToReview={() => setActiveTab('review')}
        />
      )}

      {claimTarget && (
        <ClaimModal
          foundItem={claimTarget.foundItem}
          activeUser={activeUser}
          userLostItems={userLostItems}
          initialLinkedLostItemId={claimTarget.linkedLostItemId}
          onClose={() => setClaimTarget(null)}
          onSubmitClaim={handleSubmitClaim}
        />
      )}

      {/* Subtle transient toast notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-[70] max-w-sm px-4 py-3 rounded-lg shadow-lg border text-xs font-medium flex items-center gap-2 ${
            toast.tone === 'warning'
              ? 'bg-amber-soft border-line text-amber-ink'
              : 'bg-ink border-ink text-white'
          }`}
        >
          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
