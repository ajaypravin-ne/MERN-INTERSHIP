import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { apiAxiosRequest } from "@/data/api";
import { btn, card, fieldClass, heading, label } from "@/theme";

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

  const upload = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!selectedFile) {
      setError("Choose a PDF document first.");
      return;
    }

    setError("");
    setAnswer(null);
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", selectedFile);
      const { file } = await apiAxiosRequest("/files/upload", { method: "POST", data: body });
      setFiles((current) => [file, ...current]);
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
      if (/not found/i.test(requestError.message)) {
        apiAxiosRequest("/files")
          .then(({ files: savedFiles }) => {
            setFiles(savedFiles);
            setDocumentId("");
          })
          .catch(() => {});
      }
    } finally {
      setAsking(false);
    }
  };

  const remove = async (file) => {
    setError("");
    setDeletingId(file.id);
    try {
      await apiAxiosRequest(`/files/${file.id}`, { method: "DELETE" });
      setFiles((current) => current.filter((item) => item.id !== file.id));
      if (documentId === file.id) setDocumentId("");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setDeletingId("");
    }
  };

  return (
    <section id="document-qa" className={`${card} mt-6 p-6`}>
      <div className="mb-5">
        <span className={`${label} text-secondary`}>[AI DOCUMENT ASSISTANT]</span>
        <h2 className={`mt-1 text-lg font-semibold ${heading}`}>Ask your documents</h2>
        <p className="mt-1 text-sm text-on-surface-muted">
          Upload a PDF, then ask questions about its content. Answers use documents available to your workspace.
        </p>
      </div>

      <form onSubmit={upload} className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <label htmlFor="document-upload" className="mb-2 block text-xs text-on-surface-muted">
            Upload a PDF
          </label>
          <input
            id="document-upload"
            type="file"
            accept="application/pdf,.pdf"
            onChange={(event) => {
              setSelectedFile(event.target.files?.[0] || null);
              setError("");
            }}
            disabled={uploading}
            className="min-w-0 flex-1 text-sm text-on-surface-muted file:mr-3 file:rounded file:border file:border-outline file:bg-surface file:px-3 file:py-2 file:font-display file:text-xs file:text-on-surface"
          />
          {selectedFile && <p className="mt-2 truncate text-xs text-on-surface-muted">{selectedFile.name}</p>}
        </div>
        <button type="submit" disabled={uploading || !selectedFile} className={`${btn.base} ${btn.primary}`}>
          {uploading ? "Processing PDF..." : "Upload PDF"}
        </button>
      </form>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section aria-label="Tenant documents">
          <h3 className={`mb-3 text-sm font-semibold ${heading}`}>Available documents</h3>
          {loadingFiles ? (
            <p className="py-4 text-sm text-on-surface-muted">Loading documents...</p>
          ) : files.length === 0 ? (
            <p className="py-4 text-sm text-on-surface-muted">No indexed PDF documents yet.</p>
          ) : (
            <ul className="divide-y divide-outline">
              {files.map((file) => (
                <li key={file.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{file.originalName}</p>
                    <p className="text-xs text-on-surface-muted">
                      {formatBytes(file.size)} · {file.chunkCount} chunks
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={deletingId === file.id}
                    onClick={() => remove(file)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded border border-status-red/40 px-2.5 py-1.5 font-display text-xs text-status-red transition-colors hover:bg-status-red/10 disabled:opacity-60"
                  >
                    <Trash2 size={13} />
                    {deletingId === file.id ? "Deleting..." : "Delete"}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-label="Ask about documents">
          <h3 className={`mb-3 text-sm font-semibold ${heading}`}>Ask a question</h3>
          <form onSubmit={ask} className="space-y-3">
            <label className="block text-xs text-on-surface-muted" htmlFor="document-scope">
              Search scope
            </label>
            <select
              id="document-scope"
              value={documentId}
              onChange={(event) => setDocumentId(event.target.value)}
              className={fieldClass}
            >
              <option value="">All workspace documents</option>
              {files.map((file) => (
                <option key={file.id} value={file.id}>{file.originalName}</option>
              ))}
            </select>
            <label className="block text-xs text-on-surface-muted" htmlFor="document-question">
              Question
            </label>
            <textarea
              id="document-question"
              rows={4}
              maxLength={500}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="What would you like to know about your PDF?"
              className={fieldClass}
            />
            <button type="submit" disabled={asking || loadingFiles || files.length === 0} className={`${btn.base} ${btn.outline}`}>
              {asking ? "Searching documents..." : "Ask question"}
            </button>
            {!loadingFiles && files.length === 0 && (
              <p className="text-xs text-on-surface-muted">Upload a PDF to start asking questions.</p>
            )}
          </form>
        </section>
      </div>

      {error && <p role="alert" className="mt-4 rounded border border-status-red/40 bg-status-red/10 p-3 text-sm text-status-red">{error}</p>}
      {answer && (
        <section aria-live="polite" className="mt-6 rounded border border-outline bg-surface p-4">
          <h3 className={`mb-2 text-sm font-semibold ${heading}`}>Answer</h3>
          <p className="whitespace-pre-wrap text-sm leading-6 text-on-surface">{answer.answer}</p>
          {answer.sources?.length > 0 && (
            <p className="mt-3 text-xs text-on-surface-muted">
              Sources: {answer.sources.join(", ")}
            </p>
          )}
        </section>
      )}
    </section>
  );
}

export default DocumentQA;
