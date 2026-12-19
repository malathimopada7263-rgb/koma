import React, { useState } from 'react';
import { Lock, Upload, X } from 'lucide-react';
import { getZoneById } from '../data/locations';
import { ClaimAnswer, LostFoundItem, UserProfile } from '../types/claimCheck';
import { compressImageFile } from '../utils/image';

interface ClaimModalProps {
  foundItem: LostFoundItem;
  activeUser: UserProfile;
  userLostItems: LostFoundItem[];
  initialLinkedLostItemId?: string;
  onClose: () => void;
  onSubmitClaim: (payload: {
    itemId: string;
    linkedLostItemId?: string;
    answers: ClaimAnswer[];
    proofNote: string;
    proofImageUrl?: string;
    preferredHandoverTime: string;
  }) => void;
}

export const ClaimModal: React.FC<ClaimModalProps> = ({
  foundItem,
  activeUser,
  userLostItems,
  initialLinkedLostItemId,
  onClose,
  onSubmitClaim,
}) => {
  const [answers, setAnswers] = useState<Record<string, string>>(() =>
    foundItem.privateVault.questions.reduce<Record<string, string>>((acc, q) => {
      acc[q.id] = '';
      return acc;
    }, {})
  );
  const [linkedLostItemId, setLinkedLostItemId] = useState(initialLinkedLostItemId || '');
  const [proofNote, setProofNote] = useState('');
  const [preferredHandoverTime, setPreferredHandoverTime] = useState('');
  const [proofImageUrl, setProofImageUrl] = useState<string | undefined>(undefined);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const zone = getZoneById(foundItem.locationZoneId);

  const handleProofUpload = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const compressed = await compressImageFile(file, 720, 0.72);
      setProofImageUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process proof image.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const formattedAnswers: ClaimAnswer[] = foundItem.privateVault.questions.map((q) => ({
      questionId: q.id,
      questionPrompt: q.prompt,
      answer: (answers[q.id] || '').trim(),
    }));

    if (formattedAnswers.some((a) => !a.answer)) {
      setError('Please answer every verification question before submitting your claim.');
      return;
    }

    onSubmitClaim({
      itemId: foundItem.id,
      linkedLostItemId: linkedLostItemId || undefined,
      answers: formattedAnswers,
      proofNote: proofNote.trim(),
      proofImageUrl,
      preferredHandoverTime: preferredHandoverTime.trim() || 'Flexible — coordinate with finder',
    });
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-ink/45 backdrop-blur-[2px] flex items-start justify-center overflow-y-auto p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="claim-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl bg-white border border-line rounded-xl shadow-lg my-6 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-line flex items-start justify-between gap-4">
          <div>
            <h2 id="claim-modal-title" className="font-display text-xl font-semibold text-ink">
              Submit ownership claim
            </h2>
            <p className="mt-1 text-xs text-ink-secondary">
              {foundItem.title} · {zone.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close claim dialog"
            className="w-8 h-8 rounded-md flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface-subtle cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="p-3.5 bg-canvas border border-line rounded-lg flex items-start gap-2.5 text-xs text-ink-secondary">
            <Lock className="w-4 h-4 text-accent mt-0.5 shrink-0" aria-hidden="true" />
            <p className="leading-relaxed">
              Your answers are submitted privately as{' '}
              <strong className="font-medium text-ink">{activeUser.name}</strong> and are visible
              only to the finder ({foundItem.reporterName}). Claims with vague or inconsistent
              details are automatically flagged for review.
            </p>
          </div>

          <div className="space-y-4">
            {foundItem.privateVault.questions.map((q, idx) => (
              <div key={q.id}>
                <label
                  htmlFor={`claim-q-${q.id}`}
                  className="block text-xs font-medium text-ink mb-1.5"
                >
                  {idx + 1}. {q.prompt}
                </label>
                <input
                  id={`claim-q-${q.id}`}
                  type="text"
                  required
                  value={answers[q.id] || ''}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                  placeholder="Provide specific details only the owner would know"
                  className="w-full h-10 px-3 bg-white border border-line rounded-lg text-sm text-ink placeholder:text-ink-muted"
                />
              </div>
            ))}
          </div>

          {userLostItems.length > 0 && (
            <div>
              <label htmlFor="claim-link" className="block text-xs font-medium text-ink mb-1">
                Link one of your lost reports (optional)
              </label>
              <select
                id="claim-link"
                value={linkedLostItemId}
                onChange={(e) => setLinkedLostItemId(e.target.value)}
                className="w-full h-10 px-3 bg-white border border-line rounded-lg text-xs text-ink"
              >
                <option value="">None</option>
                {userLostItems.map((lost) => (
                  <option key={lost.id} value={lost.id}>
                    {lost.title} ({lost.dateOccurred})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="claim-proof-note" className="block text-xs font-medium text-ink mb-1">
              Additional ownership proof (optional)
            </label>
            <textarea
              id="claim-proof-note"
              rows={2}
              value={proofNote}
              onChange={(e) => setProofNote(e.target.value)}
              placeholder="e.g., I can show the original purchase receipt or paired Bluetooth history during pickup."
              className="w-full p-3 bg-white border border-line rounded-lg text-sm text-ink placeholder:text-ink-muted resize-y"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-ink mb-1.5">
              Upload proof photo (receipt, older photo, or serial card — optional)
            </span>
            {proofImageUrl ? (
              <div className="flex items-center gap-3">
                <img
                  src={proofImageUrl}
                  alt="Proof preview"
                  className="w-24 h-16 object-cover rounded-md border border-line"
                />
                <button
                  type="button"
                  onClick={() => setProofImageUrl(undefined)}
                  className="text-xs font-medium text-crimson-ink hover:underline cursor-pointer"
                >
                  Remove
                </button>
              </div>
            ) : (
              <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-ink bg-canvas border border-line rounded-md hover:bg-surface-subtle cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
                {uploading ? 'Processing...' : 'Attach image'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleProofUpload(e.target.files?.[0])}
                  className="sr-only"
                />
              </label>
            )}
          </div>

          <div>
            <label htmlFor="claim-time" className="block text-xs font-medium text-ink mb-1">
              Preferred handover window
            </label>
            <input
              id="claim-time"
              type="text"
              value={preferredHandoverTime}
              onChange={(e) => setPreferredHandoverTime(e.target.value)}
              placeholder={`e.g., Tomorrow afternoon at ${zone.suggestedHandoverSpot}`}
              className="w-full h-10 px-3 bg-white border border-line rounded-lg text-sm text-ink placeholder:text-ink-muted"
            />
          </div>

          {error && <p className="text-xs font-medium text-crimson-ink">{error}</p>}

          <div className="pt-3 border-t border-line flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-ink bg-white border border-line rounded-lg hover:bg-surface-subtle cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-medium text-white bg-accent rounded-lg hover:bg-accent-hover cursor-pointer whitespace-nowrap shrink-0"
            >
              Submit verified claim
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
