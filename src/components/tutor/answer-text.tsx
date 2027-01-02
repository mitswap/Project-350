"use client";

import "katex/dist/katex.min.css";
import type { ElementContent, Root } from "hast";
import { memo } from "react";
import Markdown, { type Components } from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { splitMarkers, withMath } from "@/lib/tutor/citations";

/** Turns [S1] into a small number. Code and math stay as they are. */
function rehypeCitations({ known }: { known: readonly number[] }) {
  const replace = (children: ElementContent[]) =>
    children.flatMap((child): ElementContent[] => {
      if (child.type === "element" && child.tagName !== "code") {
        child.children = replace(child.children);
      }
      if (child.type !== "text") return [child];
      return splitMarkers(child.value, known).map((part) =>
        "text" in part
          ? { type: "text", value: part.text }
          : {
              type: "element",
              tagName: "sup",
              properties: {},
              children: [{ type: "text", value: `[${part.cite}]` }],
            },
      );
    });
  return (root: Root) => {
    root.children = replace(root.children as ElementContent[]);
  };
}

/** Wide content scrolls by itself, also with the keyboard. */
const COMPONENTS: Components = {
  pre: ({ children }) => (
    <pre tabIndex={0} className="overflow-x-auto">
      {children}
    </pre>
  ),
  table: ({ children }) => (
    <div tabIndex={0} className="overflow-x-auto">
      <table>{children}</table>
    </div>
  ),
  sup: ({ children }) => (
    <sup className="font-semibold text-primary">
      <span className="sr-only">Source </span>
      {children}
    </sup>
  ),
  span: ({ className, style, children, ...props }) => {
    const isDisplay = className === "katex-display";
    return (
      <span
        aria-hidden={props["aria-hidden"]}
        style={style}
        tabIndex={isDisplay ? 0 : undefined}
        className={
          isDisplay
            ? "katex-display block overflow-x-auto overflow-y-hidden py-1"
            : className
        }
      >
        {children}
      </span>
    );
  },
};

/**
 * AI output is untrusted. react-markdown builds elements and never uses HTML from the
 * text. Links and pictures are left out: a hidden instruction in a file could use them to
 * send data to another site. Their text stays.
 */
export const AnswerText = memo(function AnswerText({
  text,
  known,
}: {
  text: string;
  /** Numbers of the sources that exist. */
  known: readonly number[];
}) {
  return (
    <div className="answer min-w-0">
      <Markdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[
          [rehypeCitations, { known }],
          [
            rehypeKatex,
            // Bangla in formulas is fine. A huge size could cover the page.
            { strict: "ignore", maxSize: 20, errorColor: "currentColor" },
          ],
        ]}
        disallowedElements={["a", "img"]}
        unwrapDisallowed
        components={COMPONENTS}
      >
        {withMath(text)}
      </Markdown>
    </div>
  );
});
