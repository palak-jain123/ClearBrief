export function VagueWordHighlight({ text, vagueWords = [] }) {
  if (!text) return null;
  if (!vagueWords.length) return <span>{text}</span>;

  const uniqueTerms = [...new Set(vagueWords.map((v) => v.word.split('/')[0].trim()).filter(Boolean))];
  if (!uniqueTerms.length) return <span>{text}</span>;

  const escaped = uniqueTerms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(regex);

  const lookup = new Map();
  for (const vw of vagueWords) {
    const key = vw.word.split('/')[0].trim().toLowerCase();
    lookup.set(key, vw.whyUnclear);
  }

  return (
    <span style={{ whiteSpace: 'pre-wrap', lineHeight: 1.7 }}>
      {parts.map((part, idx) => {
        const why = lookup.get(part.toLowerCase());
        if (why) {
          return (
            <mark key={idx} className="vague-highlight" title={why}>
              {part}
            </mark>
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </span>
  );
}
