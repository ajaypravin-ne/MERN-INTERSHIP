import { useEffect, useState } from "react";
import { FileText, Loader2, MessageSquare, Sparkles, Trash2, Upload, X } from "lucide-react";
import { apiAxiosRequest } from "@/data/api";
import { btn, card, fieldClass, heading, label } from "@/theme";

const STARTER_QUESTIONS = [
  "Give a summary",
  "What are the key points?",
  "List important details or action items",
];

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return "Size unavailable";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function DocumentQA() {
  const [files, setFiles] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [documentId, setDocumentId] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");
  const [loadingFiles, setLoadingFiles] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [asking, setAsking] = useState(false);
  const [deletingId, setDeletingId] = useState("");

  useEffect(() => {
    let active = true;
    apiAxiosRequest("/files")
      .then(({ files: savedFiles }) => {
        if (active) setFiles(savedFiles);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoadingFiles(false);
      });
    return () => { active = false; };
  }, []);

  const syncFilesOnMissing = (message) => {
    if (!/not found/i.test(message)) return;
    apiAxiosRequest("/files")
      .then(({ files: savedFiles }) => {
        setFiles(savedFiles);
        setDocumentId("");
      })
      .catch(() => {});
  };

  const upload = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!selectedFile) {
      setError("Choose a PDF document first.");
      return;
    }

    setError("");
    setStatusMessage("");
    setAnswer(null);
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", selectedFile);
      const { file } = await apiAxiosRequest("/files/upload", { method: "POST", data: body });
      setFiles((current) => [file, ...current]);
      setDocumentId(file.id);
      setStatusMessage(`${file.originalName} uploaded and indexed (${file.chunkCount} chunks).`);
      setSelectedFile(null);
      form.reset();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setUploading(false);
    }
  };

  const ask = async (event) => {
    event.preventDefault();
    if (question.trim().length < 3) {
      setError("Ask a question using at least 3 characters.");
      return;
    }

    setError("");
    setStatusMessage("");
    setAnswer(null);
    setAsking(true);
    try {
      const result = await apiAxiosRequest("/document-qa/ask", {
        method: "POST",
        data: {
          question: question.trim(),
          ...(documentId && { documentId }),
        },
      });
      setAnswer(result);
    } catch (requestError) {
      setError(requestError.message);
      syncFilesOnMissing(requestError.message);
    } finally {
      setAsking(false);
    }
  };

  const remove = async (file) => {
    setError("");
    setStatusMessage("");
    setDeletingId(file.id);
    try {
      await apiAxiosRequest(`/files/${file.id}`, { method: "DELETE" });
      setFiles((current) => current.filter((item) => item.id !== file.id));
      if (documentId === file.id) setDocumentId("");
      setStatusMessage(`Deleted ${file.originalName}.`);
    } catch (requestError) {
      setError(requestError.message);
      syncFilesOnMissing(requestError.message);
    } finally {
      setDeletingId("");
    }
  };

  return (
    <section id="document-qa" className={`${card} mt-6 p-6`}>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3 border-b border-outline pb-4">
        <div>
          <span className={`${label} text-secondary`}>[AI DOCUMENT RAG · PINECONE + GEMINI]</span>
          <h2 className={`mt-1 text-xl font-semibold ${heading}`}>Ask your documents</h2>
          <p className="mt-1 text-sm text-on-surface-muted">
            Upload PDF documents to your private workspace, select a document or search all, and ask questions.
          </p>
        </div>
        <span className={`${label} rounded border border-primary/40 bg-primary-soft px-3 py-1.5 text-primary`}>
          {files.length} INDEXED
        </span>
      </div>

      {/* Upload Bar */}
      <form onSubmit={upload} className="rounded border border-dashed border-outline bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <label
              htmlFor="document-upload"
              className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded border border-outline bg-surface-subtle px-3.5 py-2 font-display text-xs font-semibold text-on-surface transition-colors hover:border-primary hover:text-primary"
            >
              <Upload size={14} /> Choose PDF
            </label>
            <input
              id="document-upload"
              type="file"
              accept="application/pdf,.pdf"
              onChange={(event) => {
                setSelectedFile(event.target.files?.[0] || null);
                setError("");
                setStatusMessage("");
              }}
              disabled={uploading}
              className="sr-only"
            />
            {selectedFile ? (
              <div className="flex min-w-0 items-center gap-2">
                <span className="truncate font-display text-xs text-primary">{selectedFile.name}</span>
                <span className="shrink-0 text-xs text-on-surface-muted">({formatBytes(selectedFile.size)})</span>
                <button
                  type="button"
                  onClick={() => setSelectedFile(null)}
                  aria-label="Clear selected PDF"
                  className="text-on-surface-muted hover:text-status-red"
                >
                  <X size={14} />
                </button>
              </div>
            ) : (
              <span className="text-xs text-on-surface-muted">PDF up to 5 MB · Extracted &amp; indexed automatically</span>
            )}
          </div>
          <button type="submit" disabled={uploading || !selectedFile} className={`${btn.base} ${btn.primary}`}>
            {uploading ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 size={14} className="animate-spin" /> Indexing PDF...
              </span>
            ) : (
              "> upload_pdf"
            )}
          </button>
        </div>
      </form>

      {statusMessage && (
        <p role="status" className="mt-4 rounded border border-primary/40 bg-primary-soft p-3 text-sm text-primary">
          {statusMessage}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 rounded border border-status-red/40 bg-status-red/10 p-3 text-sm text-status-red">
          {error}
        </p>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Document List */}
        <section aria-label="Tenant documents" className="lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className={`text-sm font-semibold ${heading}`}>&gt; workspace_pdfs</h3>
            {documentId && (
              <button
                type="button"
                onClick={() => setDocumentId("")}
                className="font-display text-xs text-secondary hover:text-primary"
              >
                search_all
              </button>
            )}
          </div>

          {loadingFiles ? (
            <p className="rounded border border-outline bg-surface p-6 text-center text-sm text-on-surface-muted">
              Loading documents...
            </p>
          ) : files.length === 0 ? (
            <div className="rounded border border-outline bg-surface p-6 text-center">
              <FileText size={22} className="mx-auto mb-2 text-on-surface-muted" />
              <p className="text-sm text-on-surface-muted">No indexed PDF documents yet.</p>
              <p className="mt-1 text-xs text-muted">Upload a PDF above to start asking questions.</p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {files.map((file) => {
                const isSelected = documentId === file.id;
                return (
                  <li
                    key={file.id}
                    className={`flex items-center justify-between gap-3 rounded border p-3 transition-colors ${
                      isSelected ? "border-primary bg-primary-soft/50" : "border-outline bg-surface"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setDocumentId(isSelected ? "" : file.id)}
                      className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                    >
                      <FileText size={16} className={`mt-0.5 shrink-0 ${isSelected ? "text-primary" : "text-secondary"}`} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{file.originalName}</p>
                        <p className="text-xs text-on-surface-muted">
                          {formatBytes(file.size)} · {file.chunkCount} chunks
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === file.id}
                      onClick={() => remove(file)}
                      aria-label={`Delete ${file.originalName}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded border border-status-red/40 px-2.5 py-1.5 font-display text-xs text-status-red transition-colors hover:bg-status-red/10 disabled:opacity-60"
                    >
                      <Trash2 size={13} />
                      {deletingId === file.id ? "Deleting..." : "Delete"}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Ask Question Panel */}
        <section aria-label="Ask about documents" className="lg:col-span-7">
          <h3 className={`mb-3 text-sm font-semibold ${heading}`}>&gt; ask_a_question</h3>
          <form onSubmit={ask} className="space-y-3 rounded border border-outline bg-surface p-4">
            <div>
              <label className="mb-1.5 block text-xs text-on-surface-muted" htmlFor="document-scope">
                Search scope
              </label>
              <select
                id="document-scope"
                value={documentId}
                onChange={(event) => setDocumentId(event.target.value)}
                className={fieldClass}
              >
                <option value="">All workspace documents ({files.length})</option>
                {files.map((file) => (
                  <option key={file.id} value={file.id}>{file.originalName}</option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap gap-2">
              {STARTER_QUESTIONS.map((starter) => (
                <button
                  key={starter}
                  type="button"
                  onClick={() => setQuestion(starter)}
                  className="rounded border border-outline bg-surface-subtle px-2.5 py-1 font-display text-xs text-on-surface-muted transition-colors hover:border-primary hover:text-primary"
                >
                  {starter}
                </button>
              ))}
            </div>

            <div>
              <label className="mb-1.5 block text-xs text-on-surface-muted" htmlFor="document-question">
                Question
              </label>
              <textarea
                id="document-question"
                rows={3}
                maxLength={500}
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder="Ask anything about your uploaded PDF..."
                className={fieldClass}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-on-surface-muted">
                {files.length === 0 ? "Upload a PDF to enable search." : "Tenant-isolated RAG search"}
              </span>
              <button
                type="submit"
                disabled={asking || loadingFiles || files.length === 0}
                className={`${btn.base} ${btn.primary}`}
              >
                {asking ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 size={14} className="animate-spin" /> Searching &amp; Answering...
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2">
                    <MessageSquare size={14} /> Ask question
                  </span>
                )}
              </button>
            </div>
          </form>

          {answer && (
            <section aria-live="polite" className="mt-4 rounded border border-primary/40 bg-surface p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h4 className={`inline-flex items-center gap-1.5 text-sm font-semibold text-primary ${heading}`}>
                  <Sparkles size={15} /> AI Answer
                </h4>
                <span className={`${label} text-secondary`}>
                  {answer.retrievedChunks ?? 0} CHUNKS MATCHED
                </span>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-6 text-on-surface">{answer.answer}</p>
              {answer.sources?.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-outline pt-3">
                  <span className="text-xs text-on-surface-muted">Sources:</span>
                  {answer.sources.map((src) => (
                    <span key={src} className="rounded border border-outline bg-surface-subtle px-2 py-0.5 font-display text-xs text-secondary">
                      {src}
                    </span>
                  ))}
                </div>
              )}
            </section>
          )}
        </section>
      </div>
    </section>
  );
}

export default DocumentQA;
