export function summarize(content: string) {
  const paragraphs = content
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  const summary = paragraphs.slice(0, 3).join(" ");
  return summary.length > 260 ? `${summary.slice(0, 257)}...` : summary || "Nothing to summarize yet.";
}

export function extractActions(content: string) {
  const lines = content
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => /^[-*]\s+/.test(line) || /\b(todo|must|should|try|fix|ship|deploy)\b/i.test(line));

  return lines.length ? lines.slice(0, 6) : ["No explicit action items detected."];
}

export function improveClarity(content: string) {
  return content
    .replace(/\s+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/\bvery\s+/gi, "")
    .trim();
}
