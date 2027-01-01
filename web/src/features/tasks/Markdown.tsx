import { createContext, useContext } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { linkAddress } from "../../shared/lib/linkAddress";

/** Where the list item being drawn starts in the text. */
const ItemStart = createContext(0);

interface MarkdownProps {
  source: string;
  /** Makes the boxes of a checklist clickable. */
  onToggle?: (offset: number) => void;
}

function Box({ checked, onToggle }: { checked: boolean; onToggle: (offset: number) => void }) {
  const offset = useContext(ItemStart);
  return (
    <input
      type="checkbox"
      checked={checked}
      onChange={() => onToggle(offset)}
      // The text of its item names it.
      aria-labelledby={`item-${offset}`}
    />
  );
}

/** Raw HTML is ignored by react-markdown, so the text cannot inject scripts. */
export default function Markdown({ source, onToggle }: MarkdownProps) {
  return (
    <div className="markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          li: ({ node, children, ...props }) => {
            const offset = node?.position?.start.offset ?? 0;
            return (
              <ItemStart.Provider value={offset}>
                <li {...props} id={onToggle ? `item-${offset}` : undefined}>
                  {children}
                </li>
              </ItemStart.Provider>
            );
          },
          input: ({ node: _node, ...props }) =>
            onToggle ? (
              <Box checked={Boolean(props.checked)} onToggle={onToggle} />
            ) : (
              <input {...props} />
            ),
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ),
          // Images become links: opening a card must not call other sites.
          img: ({ src, alt }) => {
            const safeHref = typeof src === "string" ? linkAddress(src) ?? undefined : undefined;
            return (
              <a href={safeHref} target="_blank" rel="noopener noreferrer">
                {alt || String(src)}
              </a>
            );
          },
        }}
      >
        {source}
      </ReactMarkdown>
    </div>
  );
}
