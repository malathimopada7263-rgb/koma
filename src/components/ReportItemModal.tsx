import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  EyeOff,
  Lock,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ITEM_CATEGORIES, ITEM_COLORS, LOCATION_ZONES } from '../data/locations';
import {
  ItemCategory,
  ItemType,
  LostFoundItem,
  UserProfile,
  VerificationQuestion,
} from '../types/claimCheck';
import { detectPublicLeakWarnings } from '../utils/flagging';
import { generateId } from '../utils/format';
import { compressImageFile } from '../utils/image';

interface ReportItemModalProps {
  initialType: ItemType;
  activeUser: UserProfile;
  defaultZoneId: string;
  onClose: () => void;
  onCreateItem: (item: LostFoundItem) => void;
}

export const ReportItemModal: React.FC<ReportItemModalProps> = ({
  initialType,
  activeUser,
  defaultZoneId,
  onClose,
  onCreateItem,
}) => {
  const [type, setType] = useState<ItemType>(initialType);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ItemCategory>('Electronics');
  const [color, setColor] = useState('Black');
  const [locationZoneId, setLocationZoneId] = useState(defaultZoneId);
  const [dateOccurred, setDateOccurred] = useState(() => new Date().toISOString().slice(0, 10));
  const [publicDescription, setPublicDescription] = useState('');

  // Image upload
  const [imageUrl, setImageUrl] = useState<string | undefined>(undefined);
  const [blurPublicImage, setBlurPublicImage] = useState(true);
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);

  // Private vault
  const [exactSpot, setExactSpot] = useState('');
  const [hiddenIdentifyingDetails, setHiddenIdentifyingDetails] = useState('');
  const [referenceNote, setReferenceNote] = useState('');
  const [questions, setQuestions] = useState<VerificationQuestion[]>([
    {
      id: generateId('q'),
      prompt: '',
      sensitivity: 'high',
      expectedAnswer: '',
    },
    {
      id: generateId('q'),
      prompt: '',
      sensitivity: 'standard',
      expectedAnswer: '',
    },
  ]);

  const [formError, setFormError] = useState('');

  const leakWarnings = useMemo(
    () => detectPublicLeakWarnings(`${title} ${publicDescription}`),
    [title, publicDescription]
  );

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setUploadError('');
    setUploading(true);
    try {
      const compressed = await compressImageFile(file);
      setImageUrl(compressed);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to upload image.');
    } finally {
      setUploading(false);
    }
  };

  const addQuestion = () => {
    if (questions.length >= 4) return;
    setQuestions((prev) => [
      ...prev,
      { id: generateId('q'), prompt: '', sensitivity: 'standard', expectedAnswer: '' },
    ]);
  };

  const updateQuestion = (id: string, patch: Partial<VerificationQuestion>) => {
    setQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  };

  const removeQuestion = (id: string) => {
    if (questions.length <= 1) return;
    setQuestions((prev) => prev.filter((q) => q.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!title.trim() || !publicDescription.trim()) {
      setFormError('Please enter a public title and a safe general description.');
      return;
    }

    const validQuestions = questions.filter(
      (q) => q.prompt.trim().length > 0 && q.expectedAnswer.trim().length > 0
    );

    if (type === 'found' && validQuestions.length === 0) {
      setFormError(
        'Add at least one private verification question with an expected answer so claimants can be verified.'
      );
      return;
    }

    const newItem: LostFoundItem = {
      id: generateId('item'),
      type,
      title: title.trim(),
      category,
      color,
      locationZoneId,
      dateOccurred,
      createdAt: new Date().toISOString(),
      publicDescription: publicDescription.trim(),
      imageUrl,
      blurPublicImage: type === 'found' && Boolean(imageUrl) ? blurPublicImage : false,
      status: 'open',
      reporterId: activeUser.id,
      reporterName: activeUser.name,
      privateVault: {
        exactSpot: exactSpot.trim() || 'Not specified',
        hiddenIdentifyingDetails: hiddenIdentifyingDetails.trim() || 'Kept confidential by reporter',
        referenceNote: referenceNote.trim() || undefined,
        questions: type === 'found' ? validQuestions : [],
      },
    };

    onCreateItem(newItem);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/45 backdrop-blur-[2px] flex items-start justify-center overflow-y-auto p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl bg-white border border-line rounded-xl shadow-lg my-6 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-line flex items-center justify-between gap-4">
          <div>
            <h2 id="report-modal-title" className="font-display text-xl font-semibold text-ink">
              Report an item
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Posting as {activeUser.name}. Private verification fields stay hidden from public view.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="w-8 h-8 rounded-md flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface-subtle cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="divide-y divide-line">
          {/* Section 1: Public Listing */}
          <div className="p-6 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-display text-sm font-semibold text-ink">
                1. Public listing (safe details only)
              </h3>
              <div className="inline-flex items-center p-0.5 bg-surface-subtle rounded-lg">
                {(['found', 'lost'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setType(t)}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      type === t ? 'bg-white text-ink shadow-xs' : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {t === 'found' ? 'I found an item' : 'I lost an item'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="report-title" className="block text-xs font-medium text-ink mb-1">
                  Generic public title
                </label>
                <input
                  id="report-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    type === 'found'
                      ? 'e.g., Silver wristwatch with dark strap'
                      : 'e.g., Black compact umbrella'
                  }
                  className="w-full h-10 px-3 bg-white border border-line rounded-lg text-sm text-ink placeholder:text-ink-muted"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="report-cat" className="block text-xs font-medium text-ink mb-1">
                    Category
                  </label>
                  <select
                    id="report-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ItemCategory)}
                    className="w-full h-10 px-3 bg-white border border-line rounded-lg text-sm text-ink"
                  >
                    {ITEM_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="report-color" className="block text-xs font-medium text-ink mb-1">
                    Primary color
                  </label>
                  <select
                    id="report-color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="w-full h-10 px-3 bg-white border border-line rounded-lg text-sm text-ink"
                  >
                    {ITEM_COLORS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="report-zone" className="block text-xs font-medium text-ink mb-1">
                    General location zone
                  </label>
                  <select
                    id="report-zone"
                    value={locationZoneId}
                    onChange={(e) => setLocationZoneId(e.target.value)}
                    className="w-full h-10 px-3 bg-white border border-line rounded-lg text-sm text-ink"
                  >
                    {LOCATION_ZONES.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name} ({z.area})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="report-date" className="block text-xs font-medium text-ink mb-1">
                    Date {type === 'found' ? 'found' : 'last seen'}
                  </label>
                  <input
                    id="report-date"
                    type="date"
                    required
                    value={dateOccurred}
                    onChange={(e) => setDateOccurred(e.target.value)}
                    className="w-full h-10 px-3 bg-white border border-line rounded-lg text-sm text-ink tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="report-desc" className="block text-xs font-medium text-ink mb-1">
                  Public description (omit unique marks, contents, or serial numbers)
                </label>
                <textarea
                  id="report-desc"
                  required
                  rows={3}
                  value={publicDescription}
                  onChange={(e) => setPublicDescription(e.target.value)}
                  placeholder="Describe only what helps the real owner recognize the general item type without giving away verification answers."
                  className="w-full p-3 bg-white border border-line rounded-lg text-sm text-ink placeholder:text-ink-muted resize-y"
                />
                {leakWarnings.length > 0 && (
                  <div className="mt-2 p-3 bg-amber-soft/55 border border-line rounded-lg flex items-start gap-2">
                    <AlertTriangle
                      className="w-4 h-4 text-amber-ink mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                    <div className="text-xs text-amber-ink space-y-0.5">
                      <p className="font-semibold">Possible private detail in public text</p>
                      {leakWarnings.map((w) => (
                        <p key={w}>{w}</p>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Photo Upload */}
              <div>
                <span className="block text-xs font-medium text-ink mb-1.5">
                  Photo upload (optional)
                </span>
                {imageUrl ? (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-3 bg-canvas border border-line rounded-lg">
                    <img
                      src={imageUrl}
                      alt="Uploaded item preview"
                      className={`w-28 h-20 object-cover rounded-md border border-line ${
                        type === 'found' && blurPublicImage ? 'blur-sm' : ''
                      }`}
                    />
                    <div className="flex-1 space-y-2">
                      {type === 'found' && (
                        <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
                          <input
                            type="checkbox"
                            checked={blurPublicImage}
                            onChange={(e) => setBlurPublicImage(e.target.checked)}
                            className="w-4 h-4 accent-accent cursor-pointer"
                          />
                          <EyeOff className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
                          <span>Blur photo in public listings until claim is verified</span>
                        </label>
                      )}
                      <button
                        type="button"
                        onClick={() => setImageUrl(undefined)}
                        className="text-xs font-medium text-crimson-ink hover:underline cursor-pointer"
                      >
                        Remove photo
                      </button>
                    </div>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center py-6 px-4 bg-canvas border border-dashed border-line-strong rounded-lg cursor-pointer hover:bg-surface-subtle transition-colors text-center">
                    <Upload className="w-5 h-5 text-ink-muted mb-1.5" aria-hidden="true" />
                    <span className="text-xs font-medium text-ink">
                      {uploading ? 'Compressing image...' : 'Click to upload a photo (PNG, JPG, WebP)'}
                    </span>
                    <span className="text-[11px] text-ink-muted mt-0.5">
                      Compressed locally in your browser before saving
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleFileChange(e.target.files?.[0])}
                      className="sr-only"
                    />
                  </label>
                )}
                {uploadError && <p className="mt-1.5 text-xs text-crimson-ink">{uploadError}</p>}
              </div>
            </div>
          </div>

          {/* Section 2: Private Verification Vault */}
          <div className="p-6 bg-canvas/70 space-y-4">
            <div className="flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-accent mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <h3 className="font-display text-sm font-semibold text-ink">
                  2. Private verification vault (hidden from public view)
                </h3>
                <p className="mt-0.5 text-xs text-ink-secondary leading-relaxed">
                  {type === 'found'
                    ? 'Only you can read these notes and expected answers. Claimants only see the question prompts.'
                    : 'Save private details you can share later to prove ownership when a match is found.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="vault-spot" className="block text-xs font-medium text-ink mb-1">
                  Exact spot inside {LOCATION_ZONES.find((z) => z.id === locationZoneId)?.name}
                </label>
                <input
                  id="vault-spot"
                  type="text"
                  value={exactSpot}
                  onChange={(e) => setExactSpot(e.target.value)}
                  placeholder="e.g., 2nd floor table next to outlet #4"
                  className="w-full h-10 px-3 bg-white border border-line rounded-lg text-sm text-ink placeholder:text-ink-muted"
                />
              </div>

              <div>
                <label htmlFor="vault-ref" className="block text-xs font-medium text-ink mb-1">
                  Internal hold note (optional)
                </label>
                <input
                  id="vault-ref"
                  type="text"
                  value={referenceNote}
                  onChange={(e) => setReferenceNote(e.target.value)}
                  placeholder="e.g., Front desk locker #B-12"
                  className="w-full h-10 px-3 bg-white border border-line rounded-lg text-sm text-ink placeholder:text-ink-muted"
                />
              </div>
            </div>

            <div>
              <label htmlFor="vault-details" className="block text-xs font-medium text-ink mb-1">
                Hidden identifying details (never shown publicly)
              </label>
              <textarea
                id="vault-details"
                rows={2}
                value={hiddenIdentifyingDetails}
                onChange={(e) => setHiddenIdentifyingDetails(e.target.value)}
                placeholder="e.g., Engraved initials inside clasp, sticker on underside, lock screen photo, or last 4 serial digits."
                className="w-full p-3 bg-white border border-line rounded-lg text-sm text-ink placeholder:text-ink-muted resize-y"
              />
            </div>

            {type === 'found' && (
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-ink">
                    Ownership verification questions
                  </span>
                  {questions.length < 4 && (
                    <button
                      type="button"
                      onClick={addQuestion}
                      className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Add question
                    </button>
                  )}
                </div>

                <div className="space-y-3">
                  {questions.map((q, index) => (
                    <div
                      key={q.id}
                      className="p-4 bg-white border border-line rounded-lg space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-ink-muted">
                          Question {index + 1}
                        </span>
                        <div className="flex items-center gap-2">
                          <select
                            aria-label={`Question ${index + 1} sensitivity`}
                            value={q.sensitivity}
                            onChange={(e) =>
                              updateQuestion(q.id, {
                                sensitivity: e.target.value as 'standard' | 'high',
                              })
                            }
                            className="h-7 px-2 bg-canvas border border-line rounded text-[11px] font-medium text-ink"
                          >
                            <option value="high">High sensitivity</option>
                            <option value="standard">Standard</option>
                          </select>
                          {questions.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeQuestion(q.id)}
                              aria-label="Remove question"
                              className="p-1 text-ink-muted hover:text-crimson-ink cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <input
                        type="text"
                        value={q.prompt}
                        onChange={(e) => updateQuestion(q.id, { prompt: e.target.value })}
                        placeholder="Question prompt shown to claimant (e.g., What engraving is on the back?)"
                        className="w-full h-9 px-3 bg-white border border-line rounded-md text-xs text-ink placeholder:text-ink-muted"
                      />
                      <input
                        type="text"
                        value={q.expectedAnswer}
                        onChange={(e) => updateQuestion(q.id, { expectedAnswer: e.target.value })}
                        placeholder="Expected answer (sealed strictly in your private vault)"
                        className="w-full h-9 px-3 bg-canvas border border-line rounded-md font-mono text-xs text-ink placeholder:font-sans placeholder:text-ink-muted"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {formError && (
            <div className="px-6 py-3 bg-crimson-soft/50 text-xs font-medium text-crimson-ink">
              {formError}
            </div>
          )}

          <div className="px-6 py-4 flex items-center justify-end gap-3 bg-white">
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
              Publish {type === 'found' ? 'found' : 'lost'} report
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
