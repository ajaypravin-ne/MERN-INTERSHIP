import { useEffect, useState } from "react";
import { apiRequest } from "@/data/api";
import { card, heading } from "@/theme";

function FileUploads() {
  const [files, setFiles] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    apiRequest("/uploads")
      .then(({ files: savedFiles }) => {
        if (active) setFiles(savedFiles);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => { active = false; };
  }, []);

  const upload = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!selectedFile) {
      setError("Choose a PNG, JPG, WEBP or PDF file first.");
      return;
    }

    setError("");
    setBusy(true);
    try {
      const body = new FormData();
      body.append("file", selectedFile);
      const { file } = await apiRequest("/uploads", { method: "POST", body });
      setFiles((current) => [file, ...current]);
      setSelectedFile(null);
      form.reset();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id) => {
    setError("");
    try {
      await apiRequest(`/uploads/${id}`, { method: "DELETE" });
      setFiles((current) => current.filter((file) => file.id !== id));
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  return (
    <section className={`${card} mt-6 p-6`}>
      <h2 className={`mb-4 text-lg font-semibold ${heading}`}>&gt; team_files</h2>
      <form onSubmit={upload} className="flex flex-wrap items-center gap-3">
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp,application/pdf"
          onChange={(event) => setSelectedFile(event.target.files?.[0] || null)}
          className="min-w-0 flex-1 text-sm text-on-surface-muted file:mr-3 file:rounded file:border file:border-outline file:bg-surface file:px-3 file:py-2 file:font-display file:text-xs file:text-on-surface"
        />
        <button type="submit" disabled={busy} className="rounded border border-primary px-4 py-2 font-display text-[13px] font-semibold text-primary transition-colors hover:bg-primary hover:text-on-primary disabled:opacity-60">
          {busy ? "Uploading..." : "Upload"}
        </button>
      </form>
      {error && <p role="alert" className="mt-3 text-sm text-status-red">{error}</p>}
      {files.length > 0 && (
        <ul className="mt-4 divide-y divide-outline">
          {files.map((file) => {
            const isImage = file.mimetype?.startsWith("image/") && file.url;
            return (
              <li key={file.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div className="flex min-w-0 items-center gap-3">
                  {isImage && (
                    <a href={file.url} target="_blank" rel="noreferrer" className="shrink-0">
                      <img
                        src={file.url}
                        alt={file.originalName}
                        className="h-12 w-12 rounded border border-outline object-cover"
                        onError={(event) => { event.currentTarget.style.display = "none"; }}
                      />
                    </a>
                  )}
                  <span className="min-w-0 truncate">{file.originalName}</span>
                </div>
                <div className="flex shrink-0 gap-3">
                  {file.url && <a href={file.url} target="_blank" rel="noreferrer" className="text-secondary hover:text-primary">Open</a>}
                  <button type="button" onClick={() => remove(file.id)} className="text-status-red hover:opacity-80">Delete</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default FileUploads;
