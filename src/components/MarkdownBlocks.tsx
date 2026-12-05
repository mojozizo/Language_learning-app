import React from "react";

function renderInlineBold(line: string): React.ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-slate-100">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

interface MarkdownBlocksProps {
  content: string;
  className?: string;
}

/**
 * Safe structured renderer for AI tutor responses without raw HTML injection.
 */
export function MarkdownBlocks({ content, className = "" }: MarkdownBlocksProps) {
  const lines = content.split("\n");

  return (
    <div className={`space-y-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300 ${className}`}>
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={idx} className="h-1.5" />;
        }

        if (/^[-*•]\s+/.test(trimmed)) {
          return (
            <div key={idx} className="flex gap-2 pl-1">
              <span aria-hidden="true" className="text-rose-600 dark:text-rose-400 select-none">
                •
              </span>
              <span>{renderInlineBold(trimmed.replace(/^[-*•]\s+/, ""))}</span>
            </div>
          );
        }

        if (/^\d+\.\s+/.test(trimmed)) {
          const match = trimmed.match(/^(\d+\.)\s+(.*)$/);
          if (match) {
            return (
              <div key={idx} className="flex gap-2 pl-1">
                <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 pt-0.5 shrink-0">
                  {match[1]}
                </span>
                <span>{renderInlineBold(match[2])}</span>
              </div>
            );
          }
        }

        return <p key={idx}>{renderInlineBold(trimmed)}</p>;
      })}
    </div>
  );
}
