'use client';

import React, { useState, useEffect, useRef, useId } from 'react';
import Link from 'next/link';
import { ArrowLeft, Plus, Trash2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Question } from '@prisma/client';
import QuestionList from '@/components/admin/QuestionList';
import QuestionFormModal from '@/components/admin/QuestionFormModal';
import { AdminSidebar } from '@/components/admin/AdminSidebar';

interface PageProps {
  params: Promise<{
    setId: string;
  }>;
}

export default function QuestionSetPage({ params }: PageProps) {
  const { setId } = React.use(params);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [setName, setSetName] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('add');
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);

  // Delete Confirmation Dialog State
  const [questionToDelete, setQuestionToDelete] = useState<Question | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteSuccess, setDeleteSuccess] = useState<string | null>(null);
  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);
  const deleteDialogTitleId = useId();

  // Sidebar state
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    fetchQuestionsAndSetInfo();
  }, [setId]);

  useEffect(() => {
    const dialog = deleteDialogRef.current;
    if (!dialog) return;
    if (questionToDelete) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [questionToDelete]);

  const fetchQuestionsAndSetInfo = async () => {
    setIsLoading(true);
    try {
      // Fetch set info
      const setsRes = await fetch('/api/admin/question-sets');
      if (setsRes.ok) {
        const setsData = await setsRes.json();
        const currentSet = setsData.questionSets?.find((s: any) => s.id === setId);
        if (currentSet) {
          setSetName(currentSet.name);
        } else {
          setSetName('Unknown Set');
        }
      }

      // Fetch questions for this set
      const res = await fetch(`/api/admin/questions?setId=${setId}`);
      if (!res.ok) throw new Error('Failed to fetch questions');
      const data = await res.json();
      setQuestions(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEditQuestion = (q: Question) => {
    setModalMode('edit');
    setEditingQuestion(q);
    setIsModalOpen(true);
  };

  const handleAddQuestion = () => {
    setModalMode('add');
    setEditingQuestion(null);
    setIsModalOpen(true);
  };

  const handleRequestDelete = (q: Question) => {
    setDeleteError(null);
    setQuestionToDelete(q);
  };

  const handleCloseDeleteDialog = () => {
    if (isDeleting) return;
    setQuestionToDelete(null);
    setDeleteError(null);
  };

  const handleConfirmDelete = async () => {
    if (!questionToDelete || isDeleting) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/admin/questions?id=${encodeURIComponent(questionToDelete.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete question');
      }

      const deletedNum = questionToDelete.questionNumber;
      setQuestionToDelete(null);
      await fetchQuestionsAndSetInfo();
      setDeleteSuccess(`Question ${deletedNum} deleted successfully.`);
      setTimeout(() => setDeleteSuccess(null), 4000);
    } catch (err: any) {
      setDeleteError(err.message || 'Failed to delete question');
    } finally {
      setIsDeleting(false);
    }
  };

  const isOutsideDialog = (e: React.PointerEvent<HTMLDialogElement>) => {
    const dialog = deleteDialogRef.current;
    if (!dialog) return false;
    const rect = dialog.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  const handleSaveQuestion = async (data: any) => {
    if (isSaving) return;
    setIsSaving(true);
    setError(null);
    try {
      if (modalMode === 'edit') {
        if (!editingQuestion) throw new Error('No question selected for editing');

        const body = { promptText: data.promptText, id: editingQuestion.id };
        const res = await fetch('/api/admin/questions', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });

        if (!res.ok) {
          const errorData = await res.json();
          throw new Error(errorData.error || 'Failed to update question');
        }
      } else {
        // Add Mode
        const body = { promptText: data.promptText, questionSetId: setId };
        const res = await fetch('/api/admin/questions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });

        if (!res.ok) {
          const errorData = await res.json();
          throw new Error(errorData.error || 'Failed to create question');
        }
      }

      await fetchQuestionsAndSetInfo();
      setIsModalOpen(false);
    } catch (err: any) {
      setError(err.message);
      alert(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#0f1423] text-slate-200">
      <AdminSidebar
        user={null}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      <div className="flex-1 flex flex-col min-h-screen relative min-w-0">
        {/* Mobile Header */}
        <div className="lg:hidden flex items-center justify-between p-4 bg-[#151b2b] border-b border-white/10 sticky top-0 z-30">
          <h1 className="text-xl font-bold text-white truncate max-w-[200px]">{setName || 'Question Set'}</h1>
          <button
            onClick={() => setIsSidebarOpen(true)}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-white/10"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        </div>

        <main className="flex-1 p-6 lg:py-10 lg:px-10 xl:px-12 space-y-6 w-full max-w-[90%] 2xl:max-w-7xl">
          <div className="flex flex-col gap-6">
            <Link
              href="/admin/questions"
              className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors w-fit"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Question Bank
            </Link>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-3xl font-bold text-white">{setName || 'Question Set'}</h1>
                <p className="text-slate-400 mt-1">Manage and edit questions belonging to this set.</p>
              </div>

              <button
                onClick={handleAddQuestion}
                className="flex items-center gap-2 px-4 py-2.5 bg-[#1E3A8A] hover:bg-[#2546a8] text-white rounded-xl text-sm font-semibold transition-colors shadow-lg shadow-blue-900/20 w-fit"
              >
                <Plus className="w-4 h-4" />
                Add New Question
              </button>
            </div>
          </div>

          {error && (
            <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 p-4 rounded-xl text-sm">
              {error}
            </div>
          )}

          {isLoading ? (
            <div className="flex justify-center items-center py-20">
              <div className="w-8 h-8 border-4 border-[#1E3A8A]/30 border-t-[#1E3A8A] rounded-full animate-spin" />
            </div>
          ) : (
            <QuestionList
              questions={questions}
              onEdit={handleEditQuestion}
              onDelete={handleRequestDelete}
              isSaving={isSaving || isDeleting}
            />
          )}
        </main>
      </div>

      <QuestionFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveQuestion}
        initialData={editingQuestion}
        isSaving={isSaving}
        mode={modalMode}
      />

      {/* Native modal dialog for delete confirmation */}
      <dialog
        ref={deleteDialogRef}
        aria-labelledby={deleteDialogTitleId}
        {...({ closedby: isDeleting ? 'none' : 'any' } as any)}
        onCancel={(e) => {
          if (isDeleting) {
            e.preventDefault();
            return;
          }
          handleCloseDeleteDialog();
        }}
        onClose={() => {
          if (!isDeleting) {
            setQuestionToDelete(null);
            setDeleteError(null);
          }
        }}
        onPointerDown={(e) => {
          if (!('closedBy' in HTMLDialogElement.prototype)) {
            pressedOutsideRef.current = isOutsideDialog(e);
          }
        }}
        onPointerUp={(e) => {
          if (!('closedBy' in HTMLDialogElement.prototype)) {
            if (!isDeleting && pressedOutsideRef.current && isOutsideDialog(e)) {
              handleCloseDeleteDialog();
            }
            pressedOutsideRef.current = false;
          }
        }}
        className="m-auto bg-[#0f1423] border border-white/10 rounded-2xl w-full max-w-md p-6 text-slate-200 shadow-2xl"
      >
        {questionToDelete && (
          <div className="space-y-5">
            <div className="flex items-start gap-3">
              <div className="shrink-0 w-10 h-10 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-rose-400" aria-hidden="true" />
              </div>
              <div>
                <h1 id={deleteDialogTitleId} className="text-base font-bold text-white">
                  Delete Question {questionToDelete.questionNumber}?
                </h1>
                <p className="text-xs text-slate-400 mt-0.5">
                  This removes the question from {setName || 'this set'}.
                </p>
              </div>
            </div>

            <div className="bg-[#151b2b] border border-white/10 rounded-xl p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Question Prompt
              </p>
              <p className="text-sm text-slate-100 leading-relaxed">
                {questionToDelete.promptText}
              </p>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              This question will be removed from <strong className="text-slate-200">new assessments</strong>, and remaining questions in this set will be renumbered automatically. Existing or in-progress student assessments will remain unaffected.
            </p>

            {deleteError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{deleteError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                autoFocus
                onClick={handleCloseDeleteDialog}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-white/10 border border-white/10 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-rose-600 hover:bg-rose-500 shadow-lg shadow-rose-900/20 transition-all disabled:opacity-50 flex items-center gap-2"
              >
                {isDeleting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                    Delete Question
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </dialog>

      {deleteSuccess && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-5 py-3 bg-emerald-600 text-white rounded-xl shadow-lg text-sm font-semibold"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{deleteSuccess}</span>
          <button
            type="button"
            onClick={() => setDeleteSuccess(null)}
            aria-label="Dismiss notification"
            className="ml-2 opacity-80 hover:opacity-100"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
