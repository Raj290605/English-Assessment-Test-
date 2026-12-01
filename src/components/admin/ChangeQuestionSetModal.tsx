'use client';

import React, { useState, useEffect, useRef, useId } from 'react';
import { X, Save, BookOpen, AlertCircle } from 'lucide-react';

export interface QuestionSetOption {
  id: string;
  name: string;
}

interface StudentAccount {
  id: string;
  studentId: string;
  name: string;
  questionSetId?: string | null;
  questionSetName?: string | null;
}

interface ChangeQuestionSetModalProps {
  isOpen: boolean;
  onClose: () => void;
  account: StudentAccount | null;
  questionSets: QuestionSetOption[];
  onSuccess: (updatedSetName: string) => void;
}

export default function ChangeQuestionSetModal({
  isOpen,
  onClose,
  account,
  questionSets,
  onSuccess,
}: ChangeQuestionSetModalProps) {
  const [selectedSetId, setSelectedSetId] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);
  const titleId = useId();
  const selectId = useId();

  useEffect(() => {
    if (isOpen && account) {
      setSelectedSetId(account.questionSetId || questionSets[0]?.id || '');
      setError(null);
    }
  }, [isOpen, account, questionSets]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && account) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen, account]);

  const isOutsideDialog = (e: React.PointerEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog) return false;
    const rect = dialog.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account || !selectedSetId || isSaving) return;

    setIsSaving(true);
    setError(null);

    try {
      const res = await fetch('/api/admin/accounts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: account.id, questionSetId: selectedSetId }),
      });

      const contentType = res.headers.get('content-type') || '';
      const data = contentType.includes('application/json') ? await res.json() : null;

      if (!res.ok) {
        throw new Error(data?.error || `Failed to update question set (${res.status})`);
      }

      onSuccess(data?.questionSetName || 'selected question set');
    } catch (err: any) {
      setError(err.message || 'Failed to update question set');
    } finally {
      setIsSaving(false);
    }
  };

  const isUnchanged = Boolean(account && selectedSetId === account.questionSetId);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: isSaving ? 'none' : 'any' } as any)}
      onCancel={(e) => {
        if (isSaving) {
          e.preventDefault();
          return;
        }
        onClose();
      }}
      onClose={() => {
        if (!isSaving && isOpen) {
          onClose();
        }
      }}
      onPointerDown={(e) => {
        if (!('closedBy' in HTMLDialogElement.prototype)) {
          pressedOutsideRef.current = isOutsideDialog(e);
        }
      }}
      onPointerUp={(e) => {
        if (!('closedBy' in HTMLDialogElement.prototype)) {
          if (!isSaving && pressedOutsideRef.current && isOutsideDialog(e)) {
            onClose();
          }
          pressedOutsideRef.current = false;
        }
      }}
      className="m-auto bg-[#0f1423] border border-white/10 rounded-2xl w-full max-w-md p-0 text-slate-200 shadow-2xl overflow-hidden"
    >
      {isOpen && account && (
        <div className="flex flex-col">
          <div className="flex items-center justify-between p-6 border-b border-white/10">
            <h1 id={titleId} className="text-xl font-bold text-white flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-blue-400" aria-hidden="true" />
              Change Question Set
            </h1>
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              aria-label="Close modal"
              className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors disabled:opacity-50"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col">
            <div className="p-6 space-y-5">
              <div className="bg-white/5 rounded-xl p-4 space-y-1">
                <p className="text-xs uppercase tracking-wider text-slate-400">Student</p>
                <p className="text-base font-semibold text-white">{account.name}</p>
                <p className="text-xs text-slate-400 font-mono">
                  {account.studentId} • Current: {account.questionSetName || 'Unassigned'}
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="bg-rose-500/10 border border-rose-500/20 text-rose-400 p-3 rounded-lg text-sm flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label htmlFor={selectId} className="block text-sm font-medium text-slate-300 mb-2">
                  Assigned Question Set <span className="text-rose-400">*</span>
                </label>
                <div className="relative">
                  <select
                    id={selectId}
                    name="questionSetId"
                    required
                    autoFocus
                    value={selectedSetId}
                    onChange={(e) => setSelectedSetId(e.target.value)}
                    disabled={isSaving || questionSets.length === 0}
                    className="w-full bg-[#151b2b] border border-white/10 rounded-xl p-3 pr-10 text-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A] focus:border-transparent transition-all appearance-none cursor-pointer disabled:opacity-50"
                  >
                    <option value="" disabled>
                      Select a Question Set...
                    </option>
                    {questionSets.map((set) => (
                      <option key={set.id} value={set.id}>
                        {set.name}
                      </option>
                    ))}
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-slate-400">
                    <svg className="h-4 w-4 fill-current" viewBox="0 0 20 20" aria-hidden="true">
                      <path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" />
                    </svg>
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-400 leading-relaxed">
                Unstarted assessments and future attempts for this student will use the selected question set. Any in-progress or completed attempts remain unchanged.
              </p>
            </div>

            <div className="p-6 border-t border-white/10 bg-white/[0.02] flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={isSaving}
                className="px-5 py-2.5 rounded-xl font-medium text-slate-300 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving || !selectedSetId || isUnchanged}
                className="px-5 py-2.5 rounded-xl font-medium text-white bg-[#1E3A8A] hover:bg-[#2546a8] shadow-lg shadow-blue-900/20 transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSaving ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Save className="w-5 h-5" aria-hidden="true" />
                )}
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </dialog>
  );
}
