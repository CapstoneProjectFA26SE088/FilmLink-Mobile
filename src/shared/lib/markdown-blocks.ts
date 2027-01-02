export type MarkdownBlock =
  | { readonly kind: 'heading'; readonly level: 1 | 2 | 3; readonly text: string }
  | { readonly kind: 'bullet'; readonly text: string }
  | { readonly kind: 'quote'; readonly text: string }
  | { readonly kind: 'code'; readonly text: string }
  | { readonly kind: 'paragraph'; readonly text: string };

function stripInlineMarkdown(text: string): string {
  return text
    .replace(/<[^>]*>/g, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .trim();
}

function parseMarkdownLineBlock(trimmed: string): MarkdownBlock | null {
  const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
  if (headingMatch) {
    const level = Math.min(3, Math.max(1, headingMatch[1]?.length ?? 1)) as 1 | 2 | 3;
    const text = stripInlineMarkdown(headingMatch[2] ?? '');
    return text.length > 0 ? { kind: 'heading', level, text } : null;
  }

  if (/^[-*+]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
    const text = stripInlineMarkdown(trimmed.replace(/^([-*+]|\d+\.)\s+/, ''));
    return text.length > 0 ? { kind: 'bullet', text } : null;
  }

  if (trimmed.startsWith('>')) {
    const text = stripInlineMarkdown(trimmed.replace(/^>\s?/, ''));
    return text.length > 0 ? { kind: 'quote', text } : null;
  }

  const text = stripInlineMarkdown(trimmed);
  return text.length > 0 ? { kind: 'paragraph', text } : null;
}

export function parseMarkdownBlocks(markdown: string): readonly MarkdownBlock[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let inCodeBlock = false;
  let codeLines: string[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed.startsWith('```')) {
      if (inCodeBlock && codeLines.length > 0) {
        blocks.push({ kind: 'code', text: codeLines.join('\n') });
        codeLines = [];
      }
      inCodeBlock = !inCodeBlock;
      continue;
    }

    if (inCodeBlock) {
      codeLines.push(rawLine);
      continue;
    }

    if (trimmed.length === 0) {
      continue;
    }

    const parsed = parseMarkdownLineBlock(trimmed);
    if (parsed) {
      blocks.push(parsed);
    }
  }

  if (inCodeBlock && codeLines.length > 0) {
    blocks.push({ kind: 'code', text: codeLines.join('\n') });
  }

  return blocks;
}
