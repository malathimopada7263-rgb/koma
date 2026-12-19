export type ItemType = 'found' | 'lost';

export type ItemCategory =
  | 'Electronics'
  | 'Keys & Access'
  | 'Bags & Wallets'
  | 'Eyewear'
  | 'Drinkware'
  | 'Jewelry & Watches'
  | 'Documents & IDs'
  | 'Clothing'
  | 'Other';

export type ItemStatus = 'open' | 'claim_pending' | 'approved' | 'closed';

export type ClaimStatus =
  | 'pending'
  | 'info_requested'
  | 'approved'
  | 'rejected'
  | 'closed';

export type FlagSeverity = 'low' | 'medium' | 'high';

export interface LocationZone {
  id: string;
  name: string;
  area: string;
  lat: number;
  lng: number;
  suggestedHandoverSpot: string;
}

export interface UserProfile {
  id: string;
  name: string;
  roleLabel: string;
  initials: string;
  memberSince: string;
}

export interface VerificationQuestion {
  id: string;
  prompt: string;
  sensitivity: 'standard' | 'high';
  /** Sealed strictly inside privateVault — never rendered in public item views */
  expectedAnswer: string;
}

export interface ItemPrivateVault {
  /** Exact spot inside the zone (e.g., "3rd floor quiet desk near outlet 4") */
  exactSpot: string;
  /** Distinguishing marks, engravings, contents, or serial suffix kept hidden */
  hiddenIdentifyingDetails: string;
  /** Internal reference code or serial suffix */
  referenceNote?: string;
  /** Verification questions; prompts are shown to claimants, expectedAnswer stays sealed */
  questions: VerificationQuestion[];
}

export interface HandoverReceipt {
  claimId: string;
  itemId: string;
  handoverCode: string;
  handoverLocation: string;
  handedOverBy: string;
  receivedBy: string;
  completedAt: string;
  method: 'qr_scan' | 'manual_code';
  checklist: {
    itemInspected: boolean;
    codeVerified: boolean;
    safeLocationConfirmed: boolean;
  };
}

export interface LostFoundItem {
  id: string;
  type: ItemType;
  title: string;
  category: ItemCategory;
  color: string;
  locationZoneId: string;
  /** YYYY-MM-DD */
  dateOccurred: string;
  createdAt: string;
  publicDescription: string;
  imageUrl?: string;
  blurPublicImage?: boolean;
  status: ItemStatus;
  reporterId: string;
  reporterName: string;
  /** Only ever rendered when viewer is the reporter */
  privateVault: ItemPrivateVault;
  approvedClaimId?: string;
  receipt?: HandoverReceipt;
}

export interface SuspiciousFlag {
  id: string;
  code:
    | 'low_alignment'
    | 'generic_answer'
    | 'rapid_claims'
    | 'timeline_mismatch'
    | 'conflicting_claim'
    | 'manual_review';
  label: string;
  reason: string;
  severity: FlagSeverity;
  source: 'auto' | 'manual';
  createdAt: string;
}

export interface ClaimAnswer {
  questionId: string;
  questionPrompt: string;
  answer: string;
}

export interface ClaimRecord {
  id: string;
  itemId: string;
  claimantId: string;
  claimantName: string;
  linkedLostItemId?: string;
  submittedAt: string;
  updatedAt: string;
  status: ClaimStatus;
  answers: ClaimAnswer[];
  proofNote: string;
  proofImageUrl?: string;
  preferredHandoverTime: string;
  finderNote?: string;
  /** 0-100 deterministic keyword overlap against expected answers (visible to finder only) */
  alignmentScore: number;
  flags: SuspiciousFlag[];
  /** Generated strictly when claim is approved */
  handoverCode?: string;
  handoverToken?: string;
  approvedAt?: string;
}

export interface MatchFactor {
  label: string;
  points: number;
  maxPoints: number;
  detail: string;
}

export interface MatchSuggestion {
  id: string;
  foundItem: LostFoundItem;
  lostItem: LostFoundItem;
  score: number;
  distanceKm: number;
  dayDiff: number;
  factors: MatchFactor[];
}

export interface AppState {
  activeUserId: string;
  viewerZoneId: string;
  profiles: UserProfile[];
  items: LostFoundItem[];
  claims: ClaimRecord[];
}

export type ActiveTab = 'browse' | 'matches' | 'activity' | 'review';
