import React, { useMemo } from 'react';
import katex from 'katex';

interface MathTextProps {
  text: string;
  className?: string;
  block?: boolean;
}

const UNICODE_TO_LATEX_IN_MATH: Array<[RegExp, string]> = [
  [/≤/g, '\\le '],
  [/≥/g, '\\ge '],
  [/≠/g, '\\ne '],
  [/≈/g, '\\approx '],
  [/∞/g, '\\infty '],
  [/±/g, '\\pm '],
  [/∓/g, '\\mp '],
  [/×/g, '\\times '],
  [/÷/g, '\\div '],
  [/·/g, '\\cdot '],
  [/∈/g, '\\in '],
  [/∉/g, '\\notin '],
  [/⊂/g, '\\subset '],
  [/⊆/g, '\\subseteq '],
  [/∪/g, '\\cup '],
  [/∩/g, '\\cap '],
  [/∅/g, '\\emptyset '],
  [/⇒/g, '\\Rightarrow '],
  [/⇔/g, '\\Leftrightarrow '],
  [/→/g, '\\to '],
  [/∀/g, '\\forall '],
  [/∃/g, '\\exists '],
  [/∑/g, '\\sum '],
  [/∏/g, '\\prod '],
  [/∫/g, '\\int '],
  [/√/g, '\\sqrt'],
  [/π/g, '\\pi '],
  [/α/g, '\\alpha '],
  [/β/g, '\\beta '],
  [/γ/g, '\\gamma '],
  [/δ/g, '\\delta '],
  [/Δ/g, '\\Delta '],
  [/θ/g, '\\theta '],
  [/λ/g, '\\lambda '],
  [/μ/g, '\\mu '],
  [/σ/g, '\\sigma '],
  [/φ/g, '\\varphi '],
  [/ω/g, '\\omega '],
  [/Ω/g, '\\Omega '],
  [/ℝ/g, '\\mathbb{R}'],
  [/ℤ/g, '\\mathbb{Z}'],
  [/ℕ/g, '\\mathbb{N}'],
  [/ℚ/g, '\\mathbb{Q}'],
  [/ℂ/g, '\\mathbb{C}'],
  [/°/g, '^\\circ '],
  [/−/g, '-'],
  [/–/g, '-'],
  [/²/g, '^2'],
  [/³/g, '^3'],
  [/⁴/g, '^4'],
  [/⁰/g, '^0'],
  [/¹/g, '^1'],
  [/⁻¹/g, '^{-1}'],
  [/₀/g, '_0'],
  [/₁/g, '_1'],
  [/₂/g, '_2'],
  [/₃/g, '_3'],
  [/₄/g, '_4'],
];

function sanitizeLatex(raw: string): string {
  let out = raw.trim();
  for (const [pattern, replacement] of UNICODE_TO_LATEX_IN_MATH) {
    out = out.replace(pattern, replacement);
  }
  // Common Vietnamese exam shorthand macros
  out = out
    .replace(/\\dfrac/g, '\\frac')
    .replace(/\\tfrac/g, '\\frac')
    .replace(/\\overrightarrow\s*([A-Za-z0-9]{1,3})(?![{A-Za-z0-9])/g, '\\overrightarrow{$1}')
    .replace(/\\vec\s*([A-Za-z0-9])(?![{A-Za-z0-9])/g, '\\vec{$1}')
    .replace(/\\tg\b/g, '\\tan')
    .replace(/\\cotg\b/g, '\\cot')
    .replace(/\\arctg\b/g, '\\arctan')
    .replace(/\\hoac\s*\{/g, '\\left[\\begin{aligned}')
    .replace(/\\heva\s*\{/g, '\\left\\{\\begin{aligned}');

  return out;
}

function renderKatexHtml(latex: string, displayMode: boolean): string {
  try {
    return katex.renderToString(sanitizeLatex(latex), {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: true,
      output: 'html',
    });
  } catch {
    return latex;
  }
}

interface Segment {
  type: 'text' | 'inline-math' | 'display-math';
  value: string;
}

/**
 * Normalizes raw stray LaTeX commands outside $...$ so imported files with missing
 * dollar signs still render cleanly without ugly raw backslash commands.
 */
function autoWrapUnescapedLatex(segmentText: string): Segment[] {
  // Detect standalone LaTeX commands like \frac{...}{...}, \sqrt{...}, \overrightarrow{AB}, \mathbb{R}
  const strayPattern =
    /(\\(?:frac|dfrac|sqrt|overrightarrow|vec|overline|widehat|mathbb|lim|int|sum|log|ln|sin|cos|tan|cot|infty|pi|alpha|beta|gamma|Delta|le|ge|ne|approx|pm|times|cdot|in|notin|subset|cup|cap|emptyset|Rightarrow|Leftrightarrow|forall|exists)(?:\s*(?:_\{[^}]*\}|\^\{[^}]*\}|_[A-Za-z0-9]|\^[A-Za-z0-9]|\[[^\]]*\]|\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}))*)/g;

  const result: Segment[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = strayPattern.exec(segmentText)) !== null) {
    if (match.index > lastIdx) {
      result.push({ type: 'text', value: segmentText.slice(lastIdx, match.index) });
    }
    result.push({ type: 'inline-math', value: match[1] });
    lastIdx = match.index + match[0].length;
  }

  if (lastIdx < segmentText.length) {
    result.push({ type: 'text', value: segmentText.slice(lastIdx) });
  }

  return result;
}

function tokenizeMath(input: string): Segment[] {
  if (!input) return [];

  // Match $$...$$, \[...\], $...$, \(...\)
  const delimiterRegex =
    /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?:\\\$|[^$\n])+?\$)/g;

  const segments: Segment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = delimiterRegex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      const plain = input.slice(lastIndex, match.index);
      segments.push(...autoWrapUnescapedLatex(plain));
    }

    const token = match[0];
    if (token.startsWith('$$') && token.endsWith('$$')) {
      segments.push({ type: 'display-math', value: token.slice(2, -2) });
    } else if (token.startsWith('\\[') && token.endsWith('\\]')) {
      segments.push({ type: 'display-math', value: token.slice(2, -2) });
    } else if (token.startsWith('\\(') && token.endsWith('\\)')) {
      segments.push({ type: 'inline-math', value: token.slice(2, -2) });
    } else if (token.startsWith('$') && token.endsWith('$')) {
      segments.push({ type: 'inline-math', value: token.slice(1, -1) });
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < input.length) {
    segments.push(...autoWrapUnescapedLatex(input.slice(lastIndex)));
  }

  return segments;
}

export const MathText: React.FC<MathTextProps> = React.memo(({ text, className = '', block = false }) => {
  const rendered = useMemo(() => {
    const lines = (text ?? '').split('\n');
    return lines.map((line, lineIdx) => {
      const segs = tokenizeMath(line);
      return (
        <React.Fragment key={lineIdx}>
          {lineIdx > 0 && <br />}
          {segs.map((seg, idx) => {
            if (seg.type === 'text') {
              return <React.Fragment key={idx}>{seg.value}</React.Fragment>;
            }
            const isDisplay = seg.type === 'display-math';
            const html = renderKatexHtml(seg.value, isDisplay);
            if (isDisplay) {
              return (
                <span
                  key={idx}
                  className="block my-2 overflow-x-auto"
                  dangerouslySetInnerHTML={{ __html: html }}
                />
              );
            }
            return (
              <span
                key={idx}
                className="inline-block align-baseline"
                dangerouslySetInnerHTML={{ __html: html }}
              />
            );
          })}
        </React.Fragment>
      );
    });
  }, [text]);

  if (block) {
    return <div className={`math-content ${className}`}>{rendered}</div>;
  }
  return <span className={`math-content ${className}`}>{rendered}</span>;
});

MathText.displayName = 'MathText';
