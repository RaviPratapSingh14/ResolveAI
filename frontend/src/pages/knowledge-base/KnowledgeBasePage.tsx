import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, BookOpen, CheckCircle2, FileText, Loader2, MessageSquareText, Search, Trash2, UploadCloud } from 'lucide-react';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { knowledgeService, type KnowledgeAnswer, type KnowledgeDocument } from '../../services/knowledgeService';
import { getApiErrorMessage } from '../../utils/apiError';
import { aiService } from '../../services/aiService';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

const formatSize = (bytes: number) => bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

export const KnowledgeBasePage: React.FC = () => {
  const reduceMotion = useReducedMotion();
  const queryClient = useQueryClient();
  const aiStatusQuery = useQuery({ queryKey: ['ai-status'], queryFn: () => aiService.status(), retry: false, staleTime: 60_000 });
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [fileTypeFilter, setFileTypeFilter] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<KnowledgeAnswer | null>(null);
  const [askError, setAskError] = useState('');

  const documentsQuery = useQuery({
    queryKey: ['knowledge-documents', searchQuery, statusFilter],
    queryFn: () => knowledgeService.list(searchQuery, statusFilter),
    refetchInterval: (query) => query.state.data?.some((doc) => doc.status === 'PROCESSING') ? 2500 : false,
  });
  const uploadMutation = useMutation({
    mutationFn: (file: File) => knowledgeService.upload(file, setUploadProgress),
    onSuccess: () => { setUploadError(''); setUploadProgress(100); queryClient.invalidateQueries({ queryKey: ['knowledge-documents'] }); },
    onError: (error) => setUploadError(getApiErrorMessage(error, 'Upload failed. Check the file and try again.')),
  });
  const deleteMutation = useMutation({
    mutationFn: (document: KnowledgeDocument) => knowledgeService.remove(document.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['knowledge-documents'] }),
    onError: (error) => setUploadError(getApiErrorMessage(error, 'Could not delete this document.')),
  });
  const askMutation = useMutation({
    mutationFn: () => knowledgeService.ask(question.trim()),
    onSuccess: (result) => { setAnswer(result); setAskError(''); },
    onError: (error) => setAskError(getApiErrorMessage(error, 'Could not answer from the knowledge base. Please retry.')),
  });

  const visibleDocuments = (documentsQuery.data ?? []).filter((document) =>
    !fileTypeFilter || document.mediaType.toLowerCase().includes(fileTypeFilter),
  );

  const handleFile = (file?: File) => {
    if (!file) return;
    setUploadError('');
    setUploadProgress(0);
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!['pdf', 'txt'].includes(ext || '')) { setUploadError('Only PDF and TXT documents are supported.'); return; }
    if (file.size > 10 * 1024 * 1024) { setUploadError('File size must be 10 MB or less.'); return; }
    uploadMutation.mutate(file);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1"><h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">Knowledge Base</h1><Badge variant="info">Source documents</Badge></div>
          <p className="text-xs sm:text-sm text-slate-400">Organization documents are extracted, chunked, embedded and used to ground support answers.</p>
          {!aiStatusQuery.isLoading && <p className="mt-1 text-[11px] text-slate-500">{aiStatusQuery.isError ? 'AI connection status is unavailable.' : aiStatusQuery.data?.available ? `Answering with ${aiStatusQuery.data.modelName} and indexed sources.` : 'Gemini is not recently verified; source-grounded answers may fall back.'}</p>}
        </div>
        <label className="inline-flex cursor-pointer">
          <input type="file" accept=".pdf,.txt,application/pdf,text/plain" className="sr-only" disabled={uploadMutation.isPending} onChange={(event) => { handleFile(event.target.files?.[0]); event.currentTarget.value = ''; }} />
          <span className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-white bg-gradient-to-r from-accent-violet to-accent-blue shadow-glow-violet ${uploadMutation.isPending ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:brightness-110'}`}><UploadCloud className="w-4 h-4" />Upload document</span>
        </label>
      </div>

      {(uploadMutation.isPending || uploadProgress > 0) && <Card className="p-4 bg-slate-900 border-slate-800 space-y-2">
        <div className="flex justify-between text-xs text-slate-300"><span>{uploadMutation.isPending ? 'Uploading and preparing document…' : 'Upload complete; embeddings processing in background'}</span><span>{uploadProgress}%</span></div>
        <div className="h-2 rounded-full bg-slate-800 overflow-hidden"><motion.div className="h-full origin-left bg-gradient-to-r from-accent-violet to-accent-blue" initial={false} animate={{ width: `${uploadProgress}%` }} transition={{ duration: reduceMotion ? 0 : 0.22, ease: 'easeOut' }} /></div>
      </Card>}
      {uploadError && <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300"><AlertCircle className="w-4 h-4" />{uploadError}</div>}

      <Card className="p-5 bg-slate-900/90 border-slate-800 space-y-4">
        <div className="flex items-center gap-2"><MessageSquareText className="w-4 h-4 text-accent-violet" /><h2 className="font-bold text-white text-sm">Ask your organization's knowledge base</h2></div>
        <form onSubmit={(event) => { event.preventDefault(); setAnswer(null); askMutation.mutate(); }} className="flex flex-col sm:flex-row gap-2">
          <input value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={2000} placeholder="Ask a question grounded in uploaded documents…" className="flex-1 px-3 py-2.5 bg-slate-850 border border-slate-750 rounded-xl text-xs sm:text-sm text-slate-100 placeholder-slate-400 focus:outline-none focus:border-accent-violet" />
          <Button type="submit" disabled={!question.trim() || askMutation.isPending} isLoading={askMutation.isPending} leftIcon={<Search className="w-3.5 h-3.5" />}>Ask knowledge base</Button>
        </form>
        {askError && <p role="alert" className="text-xs text-rose-300">{askError}<button className="ml-2 underline" onClick={() => askMutation.mutate()}>Retry</button></p>}
        {answer && <div className="rounded-xl bg-slate-850/70 border border-slate-750 p-4 space-y-3">
          <p className="text-sm text-slate-100 whitespace-pre-wrap leading-relaxed">{answer.answer}</p>
          {!answer.grounded && <p className="text-xs text-amber-300">No relevant source documents were found.</p>}
          {answer.sources.length > 0 && <div className="border-t border-slate-700 pt-3 space-y-2"><div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Supporting sources</div>{answer.sources.map((source, index) => <div key={source.documentId} className="rounded-lg bg-slate-900/80 p-3"><div className="flex items-center gap-2 text-xs font-semibold text-accent-blue"><BookOpen className="w-3.5 h-3.5" />[{index + 1}] {source.fileName}</div><p className="mt-1 text-[11px] text-slate-400">{source.excerpt}</p></div>)}</div>}
        </div>}
      </Card>

      <Card className="p-4 bg-slate-900/90 border-slate-800">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1"><Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" /><input type="search" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search document names…" className="w-full pl-10 pr-4 py-2.5 bg-slate-850 border border-slate-750 rounded-xl text-xs sm:text-sm text-slate-100 placeholder-slate-400 focus:outline-none focus:border-accent-violet" /></div>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="px-3 py-2 bg-slate-850 border border-slate-750 rounded-xl text-xs text-slate-200"><option value="">All statuses</option><option value="PROCESSING">Processing</option><option value="READY">Ready</option><option value="FAILED">Failed</option></select>
          <select value={fileTypeFilter} onChange={(event) => setFileTypeFilter(event.target.value)} aria-label="Filter by file type" className="px-3 py-2 bg-slate-850 border border-slate-750 rounded-xl text-xs text-slate-200"><option value="">All file types</option><option value="pdf">PDF</option><option value="text/plain">TXT</option></select>
        </div>
      </Card>

      {documentsQuery.isLoading ? <div className="py-12 text-center text-xs text-slate-400"><Loader2 className="w-5 h-5 mx-auto mb-2 animate-spin" />Loading documents…</div> : documentsQuery.isError ? <div role="alert" className="p-6 text-center text-xs text-rose-300">{getApiErrorMessage(documentsQuery.error, 'Could not load knowledge documents.')}</div> : visibleDocuments.length ? <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <AnimatePresence mode="popLayout" initial={false}>{visibleDocuments.map((document, index) => <motion.div key={document.id} initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98 }} transition={{ duration: reduceMotion ? 0 : 0.22, delay: reduceMotion ? 0 : Math.min(index * 0.04, 0.2) }}><Card hoverEffect className="p-5 bg-slate-900/90 border-slate-800 space-y-3">
          <div className="flex items-start justify-between gap-3"><div className="flex items-start gap-3 min-w-0"><div className="w-9 h-9 rounded-xl bg-accent-violet/15 text-accent-violet flex items-center justify-center shrink-0"><FileText className="w-4 h-4" /></div><div className="min-w-0"><h3 className="font-bold text-white text-sm break-all">{document.fileName}</h3><p className="text-[11px] text-slate-400 mt-1">{formatSize(document.sizeBytes)} · Added {new Date(document.createdAt).toLocaleDateString()} · Updated {new Date(document.updatedAt).toLocaleDateString()}</p></div></div>
            <Badge variant={document.status === 'READY' ? 'success' : document.status === 'FAILED' ? 'danger' : 'warning'} dot>{document.status.toLowerCase()}</Badge>
          </div>
          <p className="text-[11px] text-slate-500">Source file · {document.mediaType || 'Unknown file type'}</p>
          {document.status === 'READY' && <p className="text-[11px] text-slate-400 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />Indexed as {document.chunkCount} searchable chunks</p>}
          {document.status === 'PROCESSING' && <p className="text-[11px] text-slate-400 flex items-center gap-1"><Loader2 className="w-3.5 h-3.5 animate-spin text-accent-violet" />Extracting and generating embeddings…</p>}
          {document.status === 'FAILED' && <p className="text-[11px] text-rose-300">{document.errorMessage || 'Processing failed. Remove the file and upload it again.'}</p>}
          <div className="flex justify-end border-t border-slate-800 pt-2"><Button size="sm" variant="ghost" disabled={document.status === 'PROCESSING' || deleteMutation.isPending} isLoading={deleteMutation.isPending && deleteMutation.variables?.id === document.id} leftIcon={<Trash2 className="w-3.5 h-3.5 text-rose-400" />} onClick={() => deleteMutation.mutate(document)}>Delete</Button></div>
        </Card></motion.div>)}</AnimatePresence>
      </div> : <Card className="p-12 text-center bg-slate-900/80 border-slate-800"><BookOpen className="w-8 h-8 text-slate-500 mx-auto mb-3" /><h3 className="text-sm font-bold text-white">No documents found</h3><p className="text-xs text-slate-400 mt-1">Upload PDF or UTF-8 TXT documents to ground answers in your team's knowledge.</p></Card>}
    </div>
  );
};
