export function buildDocumentAnswer({ matches }) {
  if (!Array.isArray(matches) || matches.length === 0) {
    return "I could not find relevant information in your tenant's uploaded documents to answer that question.";
  }

  const excerpts = matches.slice(0, 5).map((match, index) => {
    const filename = match.metadata?.filename || "document";
    const text = typeof match.metadata?.text === "string" ? match.metadata.text.trim() : "";
    return text ? `[${filename}, passage ${index + 1}]\n${text}` : "";
  }).filter(Boolean);

  if (excerpts.length === 0) {
    return "I could not find readable passages in the matching documents.";
  }

  return `Here are the passages most relevant to your question:\n\n${excerpts.join("\n\n")}`;
}
