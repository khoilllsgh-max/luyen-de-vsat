import JSZip from 'jszip';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  ChoiceKey,
  MatchLeftKey,
  MatchRightKey,
  Part1Question,
  Part2Question,
  Part3Question,
  Part4Question,
  TrueFalseKey,
  VsatExam,
} from '../types/exam';
import { compressDataUrlImage } from './imageCompression';
import { normalizeSubject } from './subjects';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface AnswerKeyApplyStats {
  detectedSection: boolean;
  totalApplied: number;
  part1Applied: number;
  part2Applied: number;
  part3Applied: number;
  part4Applied: number;
  appliedQuestionNumbers: number[];
}

export interface ParseExamResult {
  exam: VsatExam;
  rawText: string;
  answerKeyText?: string;
  warnings: string[];
  stats: {
    part1: number;
    part2: number;
    part3: number;
    part4: number;
  };
  answerKeyStats: AnswerKeyApplyStats;
}

// ============================================================
// 1. OMML (Word Equation XML) -> Clean LaTeX Converter
// ============================================================

function getDirectChild(node: Element, localName: string): Element | null {
  for (let i = 0; i < node.children.length; i++) {
    const child = node.children[i];
    if (child.localName === localName) return child;
  }
  return null;
}

function getDirectChildren(node: Element, localName: string): Element[] {
  const res: Element[] = [];
  for (let i = 0; i < node.children.length; i++) {
    const child = node.children[i];
    if (child.localName === localName) res.push(child);
  }
  return res;
}

function getAttrVal(node: Element | null, attrName = 'val'): string {
  if (!node) return '';
  for (let i = 0; i < node.attributes.length; i++) {
    const attr = node.attributes[i];
    if (attr.localName === attrName || attr.name === attrName) {
      return attr.value;
    }
  }
  return '';
}

function mapOmmlSymbol(text: string): string {
  return text
    .replace(/≤/g, '\\le ')
    .replace(/≥/g, '\\ge ')
    .replace(/≠/g, '\\ne ')
    .replace(/≈/g, '\\approx ')
    .replace(/∞/g, '\\infty ')
    .replace(/±/g, '\\pm ')
    .replace(/×/g, '\\times ')
    .replace(/÷/g, '\\div ')
    .replace(/·/g, '\\cdot ')
    .replace(/⋅/g, '\\cdot ')
    .replace(/∈/g, '\\in ')
    .replace(/∉/g, '\\notin ')
    .replace(/⊂/g, '\\subset ')
    .replace(/∪/g, '\\cup ')
    .replace(/∩/g, '\\cap ')
    .replace(/∅/g, '\\emptyset ')
    .replace(/⇒/g, '\\Rightarrow ')
    .replace(/⇔/g, '\\Leftrightarrow ')
    .replace(/→/g, '\\to ')
    .replace(/∀/g, '\\forall ')
    .replace(/∃/g, '\\exists ')
    .replace(/π/g, '\\pi ')
    .replace(/α/g, '\\alpha ')
    .replace(/β/g, '\\beta ')
    .replace(/γ/g, '\\gamma ')
    .replace(/Δ/g, '\\Delta ')
    .replace(/θ/g, '\\theta ')
    .replace(/φ/g, '\\varphi ')
    .replace(/ω/g, '\\omega ')
    .replace(/ℝ/g, '\\mathbb{R}')
    .replace(/ℤ/g, '\\mathbb{Z}')
    .replace(/ℕ/g, '\\mathbb{N}')
    .replace(/ℚ/g, '\\mathbb{Q}')
    .replace(/−/g, '-')
    .replace(/°/g, '^\\circ ');
}

function convertOmmlNode(node: Element): string {
  const name = node.localName;

  switch (name) {
    case 'oMathPara':
    case 'oMath':
    case 'e':
    case 'num':
    case 'den':
    case 'deg':
    case 'sub':
    case 'sup':
    case 'lim':
    case 'fName': {
      let out = '';
      for (let i = 0; i < node.children.length; i++) {
        out += convertOmmlNode(node.children[i]);
      }
      return out;
    }

    case 'r': {
      let out = '';
      for (let i = 0; i < node.children.length; i++) {
        const c = node.children[i];
        if (c.localName === 't') {
          out += mapOmmlSymbol(c.textContent ?? '');
        }
      }
      return out;
    }

    case 't':
      return mapOmmlSymbol(node.textContent ?? '');

    case 'f': {
      const num = getDirectChild(node, 'num');
      const den = getDirectChild(node, 'den');
      return `\\frac{${num ? convertOmmlNode(num) : ''}}{${den ? convertOmmlNode(den) : ''}}`;
    }

    case 'rad': {
      const deg = getDirectChild(node, 'deg');
      const e = getDirectChild(node, 'e');
      const degTxt = deg ? convertOmmlNode(deg).trim() : '';
      const eTxt = e ? convertOmmlNode(e) : '';
      return degTxt ? `\\sqrt[${degTxt}]{${eTxt}}` : `\\sqrt{${eTxt}}`;
    }

    case 'sSup': {
      const e = getDirectChild(node, 'e');
      const sup = getDirectChild(node, 'sup');
      return `{${e ? convertOmmlNode(e) : ''}}^{${sup ? convertOmmlNode(sup) : ''}}`;
    }

    case 'sSub': {
      const e = getDirectChild(node, 'e');
      const sub = getDirectChild(node, 'sub');
      return `{${e ? convertOmmlNode(e) : ''}}_{${sub ? convertOmmlNode(sub) : ''}}`;
    }

    case 'sSubSup': {
      const e = getDirectChild(node, 'e');
      const sub = getDirectChild(node, 'sub');
      const sup = getDirectChild(node, 'sup');
      return `{${e ? convertOmmlNode(e) : ''}}_{${sub ? convertOmmlNode(sub) : ''}}^{${sup ? convertOmmlNode(sup) : ''}}`;
    }

    case 'nary': {
      const naryPr = getDirectChild(node, 'naryPr');
      const chrEl = naryPr ? getDirectChild(naryPr, 'chr') : null;
      const chr = getAttrVal(chrEl) || '∫';
      let cmd = '\\int';
      if (chr === '∑') cmd = '\\sum';
      else if (chr === '∏') cmd = '\\prod';
      else if (chr === '∬') cmd = '\\iint';
      else if (chr === '∮') cmd = '\\oint';
      const sub = getDirectChild(node, 'sub');
      const sup = getDirectChild(node, 'sup');
      const e = getDirectChild(node, 'e');
      const subStr = sub ? convertOmmlNode(sub).trim() : '';
      const supStr = sup ? convertOmmlNode(sup).trim() : '';
      return `${cmd}${subStr ? `_{${subStr}}` : ''}${supStr ? `^{${supStr}}` : ''} ${e ? convertOmmlNode(e) : ''}`;
    }

    case 'd': {
      const dPr = getDirectChild(node, 'dPr');
      const begChr = getAttrVal(dPr ? getDirectChild(dPr, 'begChr') : null) || '(';
      const endChr = getAttrVal(dPr ? getDirectChild(dPr, 'endChr') : null) || ')';
      const sepChr = getAttrVal(dPr ? getDirectChild(dPr, 'sepChr') : null) || '|';
      const es = getDirectChildren(node, 'e').map((el) => convertOmmlNode(el));
      const left = begChr === '{' ? '\\{' : begChr === '' ? '.' : begChr;
      const right = endChr === '}' ? '\\}' : endChr === '' ? '.' : endChr;
      return `\\left${left}${es.join(sepChr)}\\right${right}`;
    }

    case 'acc': {
      const accPr = getDirectChild(node, 'accPr');
      const chr = getAttrVal(accPr ? getDirectChild(accPr, 'chr') : null);
      const e = getDirectChild(node, 'e');
      const inner = e ? convertOmmlNode(e) : '';
      if (chr === '⃗' || chr === '→') {
        return inner.length > 1 ? `\\overrightarrow{${inner}}` : `\\vec{${inner}}`;
      }
      if (chr === '̂' || chr === '^') return `\\widehat{${inner}}`;
      if (chr === '̄' || chr === '¯') return `\\overline{${inner}}`;
      return `\\overline{${inner}}`;
    }

    case 'bar': {
      const e = getDirectChild(node, 'e');
      return `\\overline{${e ? convertOmmlNode(e) : ''}}`;
    }

    case 'func': {
      const fName = getDirectChild(node, 'fName');
      const e = getDirectChild(node, 'e');
      const fnRaw = fName ? convertOmmlNode(fName).trim() : '';
      const knownFns = ['sin', 'cos', 'tan', 'cot', 'log', 'ln', 'lim', 'max', 'min', 'exp'];
      const fnLatex = knownFns.includes(fnRaw.toLowerCase()) ? `\\${fnRaw.toLowerCase()} ` : `${fnRaw} `;
      return `${fnLatex}${e ? convertOmmlNode(e) : ''}`;
    }

    case 'limLow': {
      const e = getDirectChild(node, 'e');
      const lim = getDirectChild(node, 'lim');
      const base = e ? convertOmmlNode(e).trim() : '';
      const baseCmd = base === 'lim' ? '\\lim' : base;
      return `${baseCmd}_{${lim ? convertOmmlNode(lim) : ''}}`;
    }

    case 'limUpp': {
      const e = getDirectChild(node, 'e');
      const lim = getDirectChild(node, 'lim');
      return `\\overset{${lim ? convertOmmlNode(lim) : ''}}{${e ? convertOmmlNode(e) : ''}}`;
    }

    case 'eqArr': {
      const rows = getDirectChildren(node, 'e').map((el) => convertOmmlNode(el));
      return `\\begin{cases} ${rows.join(' \\\\ ')} \\end{cases}`;
    }

    case 'm': {
      const mrs = getDirectChildren(node, 'mr').map((mr) =>
        getDirectChildren(mr, 'e')
          .map((cell) => convertOmmlNode(cell))
          .join(' & ')
      );
      return `\\begin{pmatrix} ${mrs.join(' \\\\ ')} \\end{pmatrix}`;
    }

    case 'box':
    case 'groupChr': {
      const e = getDirectChild(node, 'e');
      return e ? convertOmmlNode(e) : '';
    }

    default: {
      // Skip property nodes like fPr, rPr, dPr, etc.
      if (name.endsWith('Pr')) return '';
      let out = '';
      for (let i = 0; i < node.children.length; i++) {
        out += convertOmmlNode(node.children[i]);
      }
      return out;
    }
  }
}

function extractParagraphText(pNode: Element, validImageIds?: Set<string>): string {
  let result = '';

  const walk = (el: Element) => {
    const name = el.localName;
    if (name === 'oMathPara' || name === 'oMath') {
      const latex = convertOmmlNode(el).trim();
      if (latex) {
        result += `$${latex}$`;
      }
      return;
    }
    if (name === 'blip' && validImageIds) {
      const embedId = getAttrVal(el, 'embed');
      if (embedId && validImageIds.has(embedId)) {
        result += `\n[[DOCX_IMG:${embedId}]]\n`;
      }
      return;
    }
    if (name === 'imagedata' && validImageIds) {
      const relId = getAttrVal(el, 'id');
      if (relId && validImageIds.has(relId)) {
        result += `\n[[DOCX_IMG:${relId}]]\n`;
      }
      return;
    }
    if (name === 'AlternateContent') {
      const choice = getDirectChild(el, 'Choice');
      if (choice) {
        walk(choice);
      } else {
        const fallback = getDirectChild(el, 'Fallback');
        if (fallback) walk(fallback);
      }
      return;
    }
    if (name === 'r') {
      const rPr = getDirectChild(el, 'rPr');
      const vertAlign = rPr ? getAttrVal(getDirectChild(rPr, 'vertAlign')) : '';
      let runText = '';
      for (let i = 0; i < el.children.length; i++) {
        const c = el.children[i];
        if (c.localName === 't') runText += c.textContent ?? '';
        else if (c.localName === 'tab') runText += ' ';
        else if (c.localName === 'br') runText += '\n';
        else if (
          c.localName === 'drawing' ||
          c.localName === 'pict' ||
          c.localName === 'AlternateContent' ||
          c.localName === 'object'
        ) {
          walk(c);
        }
      }
      if (runText) {
        if (vertAlign === 'superscript') {
          result += `$^{${runText}}$`;
        } else if (vertAlign === 'subscript') {
          result += `$_{${runText}}$`;
        } else {
          result += runText;
        }
      }
      return;
    }

    for (let i = 0; i < el.children.length; i++) {
      walk(el.children[i]);
    }
  };

  walk(pNode);
  return result.replace(/\$\$/g, '').trim();
}

const IMAGE_EXT_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  bmp: 'image/bmp',
  svg: 'image/svg+xml',
};

export async function extractDocxWithImages(
  file: File
): Promise<{ text: string; imageMap: Record<string, string> }> {
  const buffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buffer);
  const docXmlFile = zip.file('word/document.xml');
  if (!docXmlFile) {
    throw new Error('File .docx không hợp lệ (không tìm thấy word/document.xml).');
  }

  // Extract embedded web-compatible images from word/_rels/document.xml.rels
  const imageMap: Record<string, string> = {};
  const relsFile = zip.file('word/_rels/document.xml.rels');
  if (relsFile) {
    const relsXml = await relsFile.async('text');
    const relsDoc = new DOMParser().parseFromString(relsXml, 'application/xml');
    const relNodes = relsDoc.getElementsByTagName('Relationship');
    for (let i = 0; i < relNodes.length; i++) {
      const rel = relNodes[i];
      const id = rel.getAttribute('Id') || '';
      const target = rel.getAttribute('Target') || '';
      if (!id || !target) continue;
      const ext = target.split('.').pop()?.toLowerCase() ?? '';
      const mime = IMAGE_EXT_MIME[ext];
      if (!mime) continue;
      // Resolve relative OOXML media paths cleanly (e.g. "media/image1.png", "../media/image1.png", "/word/media/image1.png")
      let normalizedTarget: string;
      if (target.startsWith('/')) {
        normalizedTarget = target.slice(1);
      } else if (target.startsWith('../')) {
        normalizedTarget = target.replace(/^(\.\.\/)+/, '');
      } else {
        normalizedTarget = `word/${target.replace(/^\.\//, '')}`;
      }
      const mediaFile = zip.file(normalizedTarget) ?? zip.file(`word/${normalizedTarget}`);
      if (mediaFile) {
        const b64 = await mediaFile.async('base64');
        const rawDataUrl = `data:${mime};base64,${b64}`;
        // Compress embedded Word images right away so large diagrams fit Firestore & localStorage smoothly
        imageMap[id] = await compressDataUrlImage(rawDataUrl, 1100, 0.82);
      }
    }
  }

  const validImageIds = new Set(Object.keys(imageMap));
  const xmlText = await docXmlFile.async('text');
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlText, 'application/xml');
  const body = xmlDoc.getElementsByTagNameNS('*', 'body')[0] ?? xmlDoc.documentElement;

  const lines: string[] = [];

  for (let i = 0; i < body.children.length; i++) {
    const child = body.children[i];
    if (child.localName === 'p') {
      const line = extractParagraphText(child, validImageIds);
      if (line) lines.push(line);
    } else if (child.localName === 'tbl') {
      const rows = getDirectChildren(child, 'tr');
      for (const row of rows) {
        const cells = getDirectChildren(row, 'tc').map((tc) => {
          const ps = getDirectChildren(tc, 'p')
            .map((p) => extractParagraphText(p, validImageIds))
            .filter(Boolean);
          return ps.join(' ');
        });
        const nonEmpty = cells.filter(Boolean);
        if (nonEmpty.length > 0) {
          lines.push(nonEmpty.join(' | '));
        }
      }
    }
  }

  return { text: lines.join('\n'), imageMap };
}

export async function extractTextFromDocx(file: File): Promise<string> {
  const { text } = await extractDocxWithImages(file);
  return text;
}

// ============================================================
// 2. PDF Text & Math Extraction
// ============================================================

export async function extractTextFromPdf(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
  const pdf = await loadingTask.promise;

  const allLines: string[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();

    interface PosItem {
      str: string;
      x: number;
      y: number;
    }

    const items: PosItem[] = [];
    for (const item of content.items) {
      if ('str' in item && item.str.trim()) {
        items.push({
          str: item.str,
          x: item.transform[4],
          y: item.transform[5],
        });
      }
    }

    // Group by Y coordinate (within 4pt tolerance)
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const grouped: PosItem[][] = [];
    for (const item of items) {
      const lastGroup = grouped[grouped.length - 1];
      if (lastGroup && Math.abs(lastGroup[0].y - item.y) <= 4.5) {
        lastGroup.push(item);
      } else {
        grouped.push([item]);
      }
    }

    for (const row of grouped) {
      row.sort((a, b) => a.x - b.x);
      const line = row.map((r) => r.str).join(' ').replace(/\s{2,}/g, ' ').trim();
      if (line) allLines.push(line);
    }
  }

  return allLines.join('\n');
}

// ============================================================
// 3. Structured Vietnamese V-SAT Text / LaTeX Parser
// ============================================================

function createFallbackPart1(num: number): Part1Question {
  return {
    id: `custom-p1-${num}`,
    number: num,
    prompt: `Nội dung câu ${num} (chưa nhận diện được — bạn có thể chỉnh sửa trực tiếp).`,
    statements: [
      { id: 'a', text: 'Mệnh đề a)', isTrue: true },
      { id: 'b', text: 'Mệnh đề b)', isTrue: false },
      { id: 'c', text: 'Mệnh đề c)', isTrue: true },
      { id: 'd', text: 'Mệnh đề d)', isTrue: false },
    ],
  };
}

function createFallbackPart2(num: number): Part2Question {
  return {
    id: `custom-p2-${num}`,
    number: num,
    prompt: `Nội dung câu ${num} (chưa nhận diện được — bạn có thể chỉnh sửa trực tiếp).`,
    options: [
      { id: 'A', text: 'Phương án A' },
      { id: 'B', text: 'Phương án B' },
      { id: 'C', text: 'Phương án C' },
      { id: 'D', text: 'Phương án D' },
    ],
    correctOption: 'A',
  };
}

function createFallbackPart3(num: number): Part3Question {
  return {
    id: `custom-p3-${num}`,
    number: num,
    prompt: `Ghép mỗi ý ở Cột I với đáp án tương ứng ở Cột II (Câu ${num}):`,
    leftTitle: 'Cột I',
    rightTitle: 'Cột II',
    leftItems: [
      { id: '1', text: 'Ý 1' },
      { id: '2', text: 'Ý 2' },
      { id: '3', text: 'Ý 3' },
      { id: '4', text: 'Ý 4' },
    ],
    rightOptions: [
      { id: 'A', text: 'Đáp án A' },
      { id: 'B', text: 'Đáp án B' },
      { id: 'C', text: 'Đáp án C' },
      { id: 'D', text: 'Đáp án D' },
      { id: 'E', text: 'Đáp án E' },
      { id: 'F', text: 'Đáp án F' },
    ],
    correctPairs: { '1': 'A', '2': 'B', '3': 'C', '4': 'D' },
  };
}

function createFallbackPart4(num: number): Part4Question {
  return {
    id: `custom-p4-${num}`,
    number: num,
    prompt: `Nội dung câu trả lời ngắn ${num} (chưa nhận diện được — bạn có thể chỉnh sửa trực tiếp).`,
    correctAnswer: '0',
  };
}

function extractExplanation(block: string): { body: string; explanation?: string } {
  const match = block.match(/(?:^|\n)\s*(?:Lời giải|Hướng dẫn|Giải)\s*[:.]\s*([\s\S]*)$/i);
  if (!match || match.index === undefined) {
    return { body: block.trim() };
  }
  return {
    body: block.slice(0, match.index).trim(),
    explanation: match[1].trim(),
  };
}

function parseBoolToken(raw: string): boolean | null {
  const t = raw.trim().toUpperCase();
  if (!t) return null;
  if (t === 'Đ' || t === 'ĐÚNG' || t === 'D' || t === 'T' || t === 'TRUE') return true;
  if (t === 'S' || t === 'SAI' || t === 'F' || t === 'FALSE') return false;
  return null;
}

function parsePart1AnswerValue(raw: string): Partial<Record<TrueFalseKey, boolean>> | null {
  const cleaned = raw
    .replace(/^\s*(?:Đáp án|ĐA|Trả lời|KQ)\s*[:.]?\s*/i, '')
    .trim();
  if (!cleaned) return null;

  // 1. Keyed format: "a) Đ, b) S, c) Đ, d) S" or "a-Đ b-S c-Đ d-Đ" or multiline a) Đúng ...
  const keyed: Partial<Record<TrueFalseKey, boolean>> = {};
  const keyedRegex =
    /(?:^|[\s,;|/])([a-dA-D])\s*[).:\-–—=]\s*(Đúng|Sai|True|False|Đ|D|S|T|F)(?=$|[\s,;|/.])/gi;
  let km: RegExpExecArray | null;
  let keyedCount = 0;
  while ((km = keyedRegex.exec(cleaned)) !== null) {
    const k = km[1].toLowerCase() as TrueFalseKey;
    const val = parseBoolToken(km[2]);
    if (val !== null) {
      keyed[k] = val;
      keyedCount += 1;
    }
  }
  if (keyedCount >= 2) {
    return keyed;
  }

  // 2. Compact 4-character string after removing separators: "ĐSĐĐ", "Đ - S - Đ - S", "Đ | S | Đ | Đ", "TFTT"
  const compact = cleaned.replace(/[\s\-–—,;|/.()[\]]+/g, '');
  if (/^[ĐDSFT]{4}$/i.test(compact)) {
    const keys: TrueFalseKey[] = ['a', 'b', 'c', 'd'];
    const result: Partial<Record<TrueFalseKey, boolean>> = {};
    keys.forEach((k, idx) => {
      const val = parseBoolToken(compact[idx]);
      if (val !== null) result[k] = val;
    });
    return result;
  }

  // 3. Word-token list: "Đúng, Sai, Đúng, Sai" or "Đ - S - Đ - Đ"
  const wordTokens = cleaned
    .split(/[\s\-–—,;|/]+/)
    .map((tok) => parseBoolToken(tok.replace(/[()[\].]/g, '')))
    .filter((v): v is boolean => v !== null);
  if (wordTokens.length >= 4) {
    return {
      a: wordTokens[0],
      b: wordTokens[1],
      c: wordTokens[2],
      d: wordTokens[3],
    };
  }

  return null;
}

function parsePart2AnswerValue(raw: string): ChoiceKey | null {
  const cleaned = raw
    .replace(/^\s*(?:Đáp án|ĐA|Chọn|KQ)\s*[:.]?\s*/i, '')
    .trim();
  if (!cleaned) return null;

  const direct = cleaned.match(/^\*?([A-D])(?:\s*[.)]|\s*$|\s*[;|,])/i);
  if (direct) return direct[1].toUpperCase() as ChoiceKey;

  const explicit = cleaned.match(/(?:chọn|đáp án|đa)\s*[:.]?\s*\*?([A-D])\b/i);
  if (explicit) return explicit[1].toUpperCase() as ChoiceKey;

  return null;
}

function parsePart3AnswerValue(raw: string): Partial<Record<MatchLeftKey, MatchRightKey>> | null {
  const cleaned = raw
    .replace(/^\s*(?:Đáp án|ĐA|Ghép|KQ|Trả lời)\s*[:.]?\s*/i, '')
    .trim();
  if (!cleaned) return null;

  // 1. Explicit numbered pairs:
  // "1-B, 2-A, 3-D, 4-E", "1B-2A-3D-4E", "(1-B), (2-A)", "1 -> B", "1 nối B", "Ý 1: B", multiline "1. B\n2. A..."
  const pairs: Partial<Record<MatchLeftKey, MatchRightKey>> = {};
  const pairRegex =
    /(?:Ý\s*)?([1-4])\s*(?:nối(?:\s+với)?|ghép(?:\s+với)?|<->|->|=>|[-–—:>=→.)])?\s*([A-F])(?=$|[\s,;|/.)\]\-–—])/gi;
  let pm: RegExpExecArray | null;
  let count = 0;
  while ((pm = pairRegex.exec(cleaned)) !== null) {
    const leftKey = pm[1] as MatchLeftKey;
    const rightKey = pm[2].toUpperCase() as MatchRightKey;
    if (!pairs[leftKey]) count += 1;
    pairs[leftKey] = rightKey;
  }
  if (count >= 2) {
    return pairs;
  }

  // 2. Roman-numeral left keys: "I-B, II-A, III-D, IV-E"
  const romanMap: Record<string, MatchLeftKey> = {
    I: '1',
    II: '2',
    III: '3',
    IV: '4',
  };
  const romanPairs: Partial<Record<MatchLeftKey, MatchRightKey>> = {};
  const romanRegex =
    /\b(IV|III|II|I)\s*(?:<->|->|=>|[-–—:>=→.)])\s*([A-F])(?=$|[\s,;|/.)\]\-–—])/gi;
  let rm: RegExpExecArray | null;
  let rCount = 0;
  while ((rm = romanRegex.exec(cleaned)) !== null) {
    const lk = romanMap[rm[1].toUpperCase()];
    if (lk) {
      if (!romanPairs[lk]) rCount += 1;
      romanPairs[lk] = rm[2].toUpperCase() as MatchRightKey;
    }
  }
  if (rCount >= 2) {
    return romanPairs;
  }

  // 3. Lowercase a-d left keys: "a-B, b-A, c-D, d-E"
  const letterMap: Record<string, MatchLeftKey> = { a: '1', b: '2', c: '3', d: '4' };
  const letterPairs: Partial<Record<MatchLeftKey, MatchRightKey>> = {};
  const letterRegex =
    /(?:^|[\s,;|/(])([a-d])\s*(?:<->|->|=>|[-–—:>=→.)])\s*([A-F])(?=$|[\s,;|/.)\]\-–—])/g;
  let lm: RegExpExecArray | null;
  let lCount = 0;
  while ((lm = letterRegex.exec(cleaned)) !== null) {
    const lk = letterMap[lm[1]];
    if (lk) {
      if (!letterPairs[lk]) lCount += 1;
      letterPairs[lk] = lm[2] as MatchRightKey;
    }
  }
  if (lCount >= 2) {
    return letterPairs;
  }

  // 4. Shorthand 4-letter order: "B A D E", "B-A-D-E", "BADE", "B | A | D | E", "(B, A, D, E)"
  const compact = cleaned.replace(/[\s\-–—,;|/.()[\]]+/g, '');
  if (/^[A-F]{4}$/i.test(compact)) {
    return {
      '1': compact[0].toUpperCase() as MatchRightKey,
      '2': compact[1].toUpperCase() as MatchRightKey,
      '3': compact[2].toUpperCase() as MatchRightKey,
      '4': compact[3].toUpperCase() as MatchRightKey,
    };
  }

  return null;
}

function parsePart4AnswerValue(raw: string): string | null {
  const firstLine = raw
    .split('\n')[0]
    .replace(/^\s*(?:Đáp án|Đáp số|ĐA|KQ|Kết quả|Trả lời)\s*[:.]?\s*/i, '')
    .replace(/\s*(?:Lời giải|Hướng dẫn|Giải)\s*[:.].*$/i, '')
    .trim()
    .replace(/^\$+|\$+$/g, '')
    .replace(/\.$/, '')
    .trim();
  if (!firstLine || firstLine === '-' || firstLine === '—') return null;
  return firstLine;
}

function parsePart1Block(block: string, num: number): Part1Question {
  const { body, explanation } = extractExplanation(block);

  // Extract optional global answer line like "Đáp án: Đ - S - Đ - S" or "Đáp án: a) Đ, b) S..."
  let globalTfFlags: Partial<Record<TrueFalseKey, boolean>> = {};
  const ansLineMatch = body.match(/(?:^|\n)\s*(?:Đáp án|ĐA)\s*[:.]\s*([^\n]+)/i);
  let cleanBody = body;
  if (ansLineMatch && ansLineMatch.index !== undefined) {
    const parsedTf = parsePart1AnswerValue(ansLineMatch[1]);
    cleanBody = body.slice(0, ansLineMatch.index).trim();
    if (parsedTf) {
      globalTfFlags = parsedTf;
    }
  }

  // Split statements a) b) c) d)
  const stmtRegex = /(?:^|\n|\s)([a-dA-D])\s*[).]\s+/g;
  const matches: Array<{ key: TrueFalseKey; index: number; end: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = stmtRegex.exec(cleanBody)) !== null) {
    const k = m[1].toLowerCase() as TrueFalseKey;
    // Avoid matching 'A.' if followed by another uppercase option pattern; accept lowercase a-d primarily
    if (['a', 'b', 'c', 'd'].includes(k)) {
      matches.push({ key: k, index: m.index, end: m.index + m[0].length });
    }
  }

  const prompt = matches.length > 0 ? cleanBody.slice(0, matches[0].index).trim() : cleanBody.trim();
  const stmtMap: Record<TrueFalseKey, { text: string; isTrue: boolean }> = {
    a: { text: 'Mệnh đề a)', isTrue: globalTfFlags.a ?? true },
    b: { text: 'Mệnh đề b)', isTrue: globalTfFlags.b ?? false },
    c: { text: 'Mệnh đề c)', isTrue: globalTfFlags.c ?? true },
    d: { text: 'Mệnh đề d)', isTrue: globalTfFlags.d ?? false },
  };

  for (let i = 0; i < matches.length; i++) {
    const cur = matches[i];
    const nextIdx = i + 1 < matches.length ? matches[i + 1].index : cleanBody.length;
    let text = cleanBody.slice(cur.end, nextIdx).trim();
    let isTrue = globalTfFlags[cur.key] ?? stmtMap[cur.key].isTrue;

    // Inline markers: [Đ], [S], (Đúng), (Sai), * at start
    if (/^\*/.test(text)) {
      isTrue = true;
      text = text.replace(/^\*\s*/, '');
    }
    const inlineTag = text.match(/\s*[\[(]\s*(Đúng|Sai|Đ|S|True|False|T|F)\s*[\])]\s*$/i);
    if (inlineTag) {
      const val = inlineTag[1].toUpperCase();
      isTrue = val.startsWith('Đ') || val.startsWith('T');
      text = text.slice(0, inlineTag.index).trim();
    }

    stmtMap[cur.key] = { text: text || `Mệnh đề ${cur.key})`, isTrue };
  }

  return {
    id: `import-p1-${num}`,
    number: num,
    prompt: prompt || `Câu ${num}:`,
    statements: (['a', 'b', 'c', 'd'] as TrueFalseKey[]).map((k) => ({
      id: k,
      text: stmtMap[k].text,
      isTrue: stmtMap[k].isTrue,
    })),
    explanation,
  };
}

function parsePart2Block(block: string, num: number): Part2Question {
  const { body, explanation } = extractExplanation(block);

  let correctOption: ChoiceKey = 'A';
  let cleanBody = body;
  const ansMatch = body.match(/(?:^|\n)\s*(?:Đáp án|ĐA|Chọn)\s*[:.]\s*([A-D])/i);
  if (ansMatch && ansMatch.index !== undefined) {
    correctOption = ansMatch[1].toUpperCase() as ChoiceKey;
    cleanBody = body.slice(0, ansMatch.index).trim();
  }

  const optRegex = /(?:^|\n|\s)(\*?)([A-D])\s*[.)]\s+/g;
  const matches: Array<{ key: ChoiceKey; starred: boolean; index: number; end: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = optRegex.exec(cleanBody)) !== null) {
    matches.push({
      key: m[2] as ChoiceKey,
      starred: Boolean(m[1]),
      index: m.index,
      end: m.index + m[0].length,
    });
  }

  const prompt = matches.length > 0 ? cleanBody.slice(0, matches[0].index).trim() : cleanBody.trim();
  const optMap: Record<ChoiceKey, string> = {
    A: 'Phương án A',
    B: 'Phương án B',
    C: 'Phương án C',
    D: 'Phương án D',
  };

  for (let i = 0; i < matches.length; i++) {
    const cur = matches[i];
    const nextIdx = i + 1 < matches.length ? matches[i + 1].index : cleanBody.length;
    let text = cleanBody.slice(cur.end, nextIdx).trim();
    if (cur.starred) correctOption = cur.key;
    if (/\s*[\[(]\s*(?:Đúng|Đ|\*)\s*[\])]\s*$/i.test(text)) {
      correctOption = cur.key;
      text = text.replace(/\s*[\[(]\s*(?:Đúng|Đ|\*)\s*[\])]\s*$/i, '').trim();
    }
    optMap[cur.key] = text || `Phương án ${cur.key}`;
  }

  return {
    id: `import-p2-${num}`,
    number: num,
    prompt: prompt || `Câu ${num}:`,
    options: (['A', 'B', 'C', 'D'] as ChoiceKey[]).map((k) => ({ id: k, text: optMap[k] })),
    correctOption,
    explanation,
  };
}

function parsePart3Block(block: string, num: number): Part3Question {
  const { body, explanation } = extractExplanation(block);

  const correctPairs: Record<MatchLeftKey, MatchRightKey> = {
    '1': 'A',
    '2': 'B',
    '3': 'C',
    '4': 'D',
  };

  let cleanBody = body;
  const ansMatch = body.match(/(?:^|\n)\s*(?:Đáp án|ĐA|Ghép)\s*[:.]\s*([^\n]+(?:\n\s*(?:Ý\s*)?[1-4]\s*(?:[-–—:>=→.)]|->)\s*[A-F][^\n]*)*)/i);
  if (ansMatch && ansMatch.index !== undefined) {
    const parsedPairs = parsePart3AnswerValue(ansMatch[1]);
    cleanBody = body.slice(0, ansMatch.index).trim();
    if (parsedPairs) {
      Object.assign(correctPairs, parsedPairs);
    }
  }

  // Extract left items 1. 2. 3. 4. and right items A. B. C. D. E. F.
  const leftMap: Record<MatchLeftKey, string> = {
    '1': 'Ý 1',
    '2': 'Ý 2',
    '3': 'Ý 3',
    '4': 'Ý 4',
  };
  const rightMap: Record<MatchRightKey, string> = {
    A: 'Đáp án A',
    B: 'Đáp án B',
    C: 'Đáp án C',
    D: 'Đáp án D',
    E: 'Đáp án E',
    F: 'Đáp án F',
  };

  const lines = cleanBody.split('\n').map((l) => l.trim()).filter(Boolean);
  const promptLines: string[] = [];
  let startedItems = false;

  for (const line of lines) {
    // Support table-row pipe syntax from docx: "1. ... | A. ..."
    const parts = line.includes(' | ') ? line.split(' | ').map((s) => s.trim()) : [line];
    let matchedAny = false;

    for (const seg of parts) {
      if (/^(?:Cột\s*(?:I|II|1|2)|Bên trái|Bên phải)/i.test(seg)) {
        startedItems = true;
        matchedAny = true;
        continue;
      }
      const leftM = seg.match(/^([1-4])\s*[.)]\s+(.+)$/);
      if (leftM) {
        leftMap[leftM[1] as MatchLeftKey] = leftM[2].trim();
        startedItems = true;
        matchedAny = true;
        continue;
      }
      const rightM = seg.match(/^([A-F])\s*[.)]\s+(.+)$/);
      if (rightM) {
        rightMap[rightM[1] as MatchRightKey] = rightM[2].trim();
        startedItems = true;
        matchedAny = true;
        continue;
      }
    }

    if (!matchedAny && !startedItems) {
      promptLines.push(line);
    }
  }

  return {
    id: `import-p3-${num}`,
    number: num,
    prompt: promptLines.join(' ').trim() || `Ghép mỗi ý ở Cột I với đáp án tương ứng ở Cột II:`,
    leftTitle: 'Cột I',
    rightTitle: 'Cột II',
    leftItems: (['1', '2', '3', '4'] as MatchLeftKey[]).map((k) => ({ id: k, text: leftMap[k] })),
    rightOptions: (['A', 'B', 'C', 'D', 'E', 'F'] as MatchRightKey[]).map((k) => ({
      id: k,
      text: rightMap[k],
    })),
    correctPairs,
    explanation,
  };
}

function parsePart4Block(block: string, num: number): Part4Question {
  const { body, explanation } = extractExplanation(block);

  let correctAnswer = '0';
  let cleanBody = body;
  const ansMatch = body.match(/(?:^|\n)\s*(?:Đáp án|Đáp số|ĐA|KQ|Kết quả)\s*[:.]\s*([^\n]+)/i);
  if (ansMatch && ansMatch.index !== undefined) {
    correctAnswer = ansMatch[1].trim().replace(/^\$|\$$/g, '');
    cleanBody = body.slice(0, ansMatch.index).trim();
  }

  return {
    id: `import-p4-${num}`,
    number: num,
    prompt: cleanBody || `Câu trả lời ngắn ${num}:`,
    correctAnswer,
    explanation,
  };
}

function inferPartFromBlock(block: string): 1 | 2 | 3 | 4 {
  const hasABCDEF = /(?:^|\n|\s)E\s*[.)]\s+/.test(block) && /(?:^|\n|\s)F\s*[.)]\s+/.test(block);
  const has1234 = /(?:^|\n|\s)1\s*[.)]\s+/.test(block) && /(?:^|\n|\s)4\s*[.)]\s+/.test(block);
  if (hasABCDEF || (has1234 && /Cột\s*(?:I|II|1|2)|ghép/i.test(block))) {
    return 3;
  }
  const hasLowerABCD =
    /(?:^|\n|\s)a\s*[).]\s+/.test(block) &&
    /(?:^|\n|\s)b\s*[).]\s+/.test(block) &&
    /(?:^|\n|\s)c\s*[).]\s+/.test(block);
  if (hasLowerABCD) return 1;

  const hasUpperABCD =
    /(?:^|\n|\s)\*?A\s*[.)]\s+/.test(block) &&
    /(?:^|\n|\s)\*?B\s*[.)]\s+/.test(block) &&
    /(?:^|\n|\s)\*?C\s*[.)]\s+/.test(block);
  if (hasUpperABCD) return 2;

  return 4;
}

// ============================================================
// 4. End-of-File Answer Key Detection, Parsing & Auto-Apply
// ============================================================

interface ParsedAnswerEntry {
  part: 1 | 2 | 3 | 4;
  globalNum: number;
  part1?: Partial<Record<TrueFalseKey, boolean>>;
  part2?: ChoiceKey;
  part3?: Partial<Record<MatchLeftKey, MatchRightKey>>;
  part4?: string;
  explanation?: string;
}

function resolveQuestionTarget(
  rawNum: number,
  activePart: 1 | 2 | 3 | 4 | null,
  counts: { part1: number; part2: number; part3: number; part4: number }
): { part: 1 | 2 | 3 | 4; globalNum: number } | null {
  if (!Number.isFinite(rawNum) || rawNum < 1) return null;

  const p1End = counts.part1;
  const p2End = p1End + counts.part2;
  const p3End = p2End + counts.part3;
  const p4End = p3End + counts.part4;

  if (activePart === 1) {
    if (rawNum >= 1 && rawNum <= counts.part1) return { part: 1, globalNum: rawNum };
  } else if (activePart === 2) {
    if (rawNum > p1End && rawNum <= p2End) return { part: 2, globalNum: rawNum };
    if (rawNum >= 1 && rawNum <= counts.part2) return { part: 2, globalNum: p1End + rawNum };
  } else if (activePart === 3) {
    if (rawNum > p2End && rawNum <= p3End) return { part: 3, globalNum: rawNum };
    if (rawNum >= 1 && rawNum <= counts.part3) return { part: 3, globalNum: p2End + rawNum };
  } else if (activePart === 4) {
    if (rawNum > p3End && rawNum <= p4End) return { part: 4, globalNum: rawNum };
    if (rawNum >= 1 && rawNum <= counts.part4) return { part: 4, globalNum: p3End + rawNum };
  }

  // Global flat numbering fallback (e.g. 1..25)
  if (rawNum >= 1 && rawNum <= p1End) return { part: 1, globalNum: rawNum };
  if (rawNum > p1End && rawNum <= p2End) return { part: 2, globalNum: rawNum };
  if (rawNum > p2End && rawNum <= p3End) return { part: 3, globalNum: rawNum };
  if (rawNum > p3End && rawNum <= p4End) return { part: 4, globalNum: rawNum };
  return null;
}

function detectPartHeadingFromLine(line: string): 1 | 2 | 3 | 4 | null {
  const m = line.match(
    /^\s*(?:[-=*#\s]*)(?:PHẦN|Phần)\s+(IV|III|II|I|[1-4])\b/i
  );
  if (!m) return null;
  const tok = m[1].toUpperCase();
  if (tok === 'I' || tok === '1') return 1;
  if (tok === 'II' || tok === '2') return 2;
  if (tok === 'III' || tok === '3') return 3;
  return 4;
}

function parseCellQuestionNumber(cell: string): number | null {
  const m = cell.trim().match(/^(?:Câu|Bài)?\s*(\d{1,2})\s*[:.)\-]?$/i);
  if (!m) return null;
  return Number(m[1]);
}

function parseAnswerKeyEntries(
  answerText: string,
  counts = { part1: 9, part2: 6, part3: 5, part4: 5 }
): Map<number, ParsedAnswerEntry> {
  const map = new Map<number, ParsedAnswerEntry>();
  const lines = answerText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  let activePart: 1 | 2 | 3 | 4 | null = null;

  const storeRawAnswer = (
    rawNum: number,
    rawVal: string,
    overridePart?: 1 | 2 | 3 | 4 | null
  ): boolean => {
    const target = resolveQuestionTarget(rawNum, overridePart ?? activePart, counts);
    if (!target) return false;
    const { body, explanation } = extractExplanation(rawVal);
    const valStr = body.trim();

    if (target.part === 1) {
      const tf = parsePart1AnswerValue(valStr);
      if (!tf) return false;
      const existing = map.get(target.globalNum);
      map.set(target.globalNum, {
        part: 1,
        globalNum: target.globalNum,
        part1: { ...(existing?.part1 ?? {}), ...tf },
        explanation: explanation || existing?.explanation,
      });
      return true;
    }

    if (target.part === 2) {
      const opt = parsePart2AnswerValue(valStr);
      if (!opt) return false;
      const existing = map.get(target.globalNum);
      map.set(target.globalNum, {
        part: 2,
        globalNum: target.globalNum,
        part2: opt,
        explanation: explanation || existing?.explanation,
      });
      return true;
    }

    if (target.part === 3) {
      const pairs = parsePart3AnswerValue(valStr);
      if (!pairs) return false;
      const existing = map.get(target.globalNum);
      map.set(target.globalNum, {
        part: 3,
        globalNum: target.globalNum,
        part3: { ...(existing?.part3 ?? {}), ...pairs },
        explanation: explanation || existing?.explanation,
      });
      return true;
    }

    const shortAns = parsePart4AnswerValue(valStr);
    if (!shortAns) return false;
    const existing = map.get(target.globalNum);
    map.set(target.globalNum, {
      part: 4,
      globalNum: target.globalNum,
      part4: shortAns,
      explanation: explanation || existing?.explanation,
    });
    return true;
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // Check for Part I / II / III / IV heading inside answer key
    const partFromLine = detectPartHeadingFromLine(line);
    if (partFromLine) {
      activePart = partFromLine;
      i += 1;
      continue;
    }

    // Skip pure section title lines like "BẢNG ĐÁP ÁN" / "ĐÁP ÁN"
    if (
      /^[-=*_\s]*(?:BẢNG\s+ĐÁP\s+ÁN|ĐÁP\s+ÁN(?:\s+(?:ĐỀ\s+THI|THAM\s+KHẢO|CHI\s+TIẾT|CHÍNH\s+THỨC|VÀ\s+HƯỚNG\s+DẪN|&\s*LỜI\s+GIẢI|CÁC\s+CÂU))?|HƯỚNG\s+DẪN\s+CHẤM|HƯỚNG\s+DẪN\s+GIẢI|ANSWER\s+KEY|KEY)\s*[:.\-=*_\s]*$/i.test(
        line
      )
    ) {
      i += 1;
      continue;
    }

    // Case A: Pipe-separated Word table rows (" | ")
    if (line.includes(' | ')) {
      const cells = line.split(' | ').map((c) => c.trim());

      // A1. Check horizontal header row of question numbers: e.g. "Câu | 1 | 2 | 3 | ..."
      const hasLeadingLabel = /^(?:Câu|Bài|STT|Mã|Ý|Mệnh đề)/i.test(cells[0]) && parseCellQuestionNumber(cells[0]) === null;
      const startCol = hasLeadingLabel ? 1 : 0;
      const headerNums: Array<{ col: number; num: number }> = [];
      for (let c = startCol; c < cells.length; c++) {
        const n = parseCellQuestionNumber(cells[c]);
        if (n !== null) headerNums.push({ col: c, num: n });
      }

      if (headerNums.length >= 2 && headerNums.length >= cells.length - startCol - 1) {
        // Check if next 2..4 rows are Part 1 matrix rows (a, b, c, d) OR Part 3 matrix rows (1, 2, 3, 4)
        let consumedMatrix = false;
        if (i + 1 < lines.length && lines[i + 1].includes(' | ')) {
          const p1MatrixRows: Array<{ key: TrueFalseKey; cells: string[] }> = [];
          let look1 = i + 1;
          while (look1 < lines.length && look1 <= i + 4 && lines[look1].includes(' | ')) {
            const rCells = lines[look1].split(' | ').map((c) => c.trim());
            const keyMatch = rCells[0].match(/^(?:Ý|Mệnh đề)?\s*([a-d])\s*[).:]?$/i);
            if (!keyMatch) break;
            p1MatrixRows.push({
              key: keyMatch[1].toLowerCase() as TrueFalseKey,
              cells: rCells,
            });
            look1 += 1;
          }

          if (p1MatrixRows.length >= 2) {
            for (const { col, num } of headerNums) {
              const target = resolveQuestionTarget(num, 1, counts);
              if (!target || target.part !== 1) continue;
              const tf: Partial<Record<TrueFalseKey, boolean>> = {};
              let foundAny = false;
              for (const mr of p1MatrixRows) {
                const rawCell = mr.cells[col] ?? '';
                const val = parseBoolToken(rawCell);
                if (val !== null) {
                  tf[mr.key] = val;
                  foundAny = true;
                }
              }
              if (foundAny) {
                const existing = map.get(target.globalNum);
                map.set(target.globalNum, {
                  part: 1,
                  globalNum: target.globalNum,
                  part1: { ...(existing?.part1 ?? {}), ...tf },
                  explanation: existing?.explanation,
                });
              }
            }
            i = look1;
            consumedMatrix = true;
          }

          // Check Part 3 matching matrix rows (1, 2, 3, 4 -> A..F)
          if (!consumedMatrix) {
            const p3MatrixRows: Array<{ key: MatchLeftKey; cells: string[] }> = [];
            let look3 = i + 1;
            while (look3 < lines.length && look3 <= i + 4 && lines[look3].includes(' | ')) {
              const rCells = lines[look3].split(' | ').map((c) => c.trim());
              const keyMatch = rCells[0].match(/^(?:Ý|Cột\s*I|Mục)?\s*([1-4])\s*[).:]?$/i);
              if (!keyMatch) break;
              p3MatrixRows.push({
                key: keyMatch[1] as MatchLeftKey,
                cells: rCells,
              });
              look3 += 1;
            }

            if (p3MatrixRows.length >= 2) {
              let matchedP3Matrix = false;
              for (const { col, num } of headerNums) {
                const target = resolveQuestionTarget(num, activePart === 3 ? 3 : null, counts);
                if (!target || target.part !== 3) continue;
                const pairs: Partial<Record<MatchLeftKey, MatchRightKey>> = {};
                let foundAny = false;
                for (const mr of p3MatrixRows) {
                  const rawCell = (mr.cells[col] ?? '').trim();
                  const rightM = rawCell.match(/^(?:[1-4]\s*[-–—:>=→.)]\s*)?([A-F])\b/i);
                  if (rightM) {
                    pairs[mr.key] = rightM[1].toUpperCase() as MatchRightKey;
                    foundAny = true;
                  }
                }
                if (foundAny) {
                  matchedP3Matrix = true;
                  const existing = map.get(target.globalNum);
                  map.set(target.globalNum, {
                    part: 3,
                    globalNum: target.globalNum,
                    part3: { ...(existing?.part3 ?? {}), ...pairs },
                    explanation: existing?.explanation,
                  });
                }
              }
              if (matchedP3Matrix) {
                i = look3;
                consumedMatrix = true;
              }
            }
          }
        }
        if (consumedMatrix) continue;

        // Otherwise check if next line is the paired answer row: "Đáp án | B | A | D | ..."
        if (i + 1 < lines.length && lines[i + 1].includes(' | ')) {
          const valCells = lines[i + 1].split(' | ').map((c) => c.trim());
          const valHasLabel =
            /^(?:Đáp án|ĐA|Chọn|KQ|Trả lời|Đáp số)/i.test(valCells[0]) &&
            parsePart2AnswerValue(valCells[0]) === null;
          const valOffset = valHasLabel && !hasLeadingLabel ? 1 : !valHasLabel && hasLeadingLabel ? -1 : 0;

          let matchedInRow = 0;
          for (const { col, num } of headerNums) {
            const vIdx = col + valOffset;
            if (vIdx >= 0 && vIdx < valCells.length) {
              if (storeRawAnswer(num, valCells[vIdx])) {
                matchedInRow += 1;
              }
            }
          }
          if (matchedInRow >= 1) {
            i += 2;
            continue;
          }
        }
      }

      // A2. Row-per-question Part 1 or Part 3 table:
      // "Câu 1 | Đ | S | Đ | Đ" OR "Câu 16 | 1-B | 2-A | 3-D | 4-E" OR "16 | B | A | D | E"
      const firstNum = parseCellQuestionNumber(cells[0]);
      if (firstNum !== null && cells.length >= 5) {
        const joinedVals = cells.slice(1, 5).join(' ');
        const inferredPart =
          activePart ??
          (firstNum <= counts.part1
            ? 1
            : firstNum > counts.part1 + counts.part2 && firstNum <= counts.part1 + counts.part2 + counts.part3
              ? 3
              : null);
        if (storeRawAnswer(firstNum, joinedVals, inferredPart)) {
          i += 1;
          continue;
        }
      }

      // A3. Key-value pairs in table row: "Câu 10 | B | Câu 11 | A" or "10. B | 11. A" or "Câu 16 | 1-B, 2-A, 3-D, 4-E"
      let consumedPipeRow = false;
      for (let c = 0; c < cells.length; c++) {
        const cell = cells[c];
        const cellNumOnly = parseCellQuestionNumber(cell);
        if (cellNumOnly !== null && c + 1 < cells.length) {
          if (storeRawAnswer(cellNumOnly, cells[c + 1])) {
            consumedPipeRow = true;
            c += 1;
            continue;
          }
        }
        const inlineCell = cell.match(/^(?:Câu|Bài)?\s*(\d{1,2})\s*[:.)\-–—]\s*(.+)$/i);
        if (inlineCell) {
          if (storeRawAnswer(Number(inlineCell[1]), inlineCell[2])) {
            consumedPipeRow = true;
          }
        }
      }
      if (consumedPipeRow) {
        i += 1;
        continue;
      }
    }

    // Case B: Multiple compact answers on a single line
    // B1. Multiple "Câu N: ..." on one line
    const multiCauMatches = [...line.matchAll(/(?:Câu|Bài)\s+(\d{1,2})\s*[:.)\-–—]?\s*/gi)];
    if (multiCauMatches.length >= 2) {
      for (let mIdx = 0; mIdx < multiCauMatches.length; mIdx++) {
        const cur = multiCauMatches[mIdx];
        const start = (cur.index ?? 0) + cur[0].length;
        const end =
          mIdx + 1 < multiCauMatches.length
            ? (multiCauMatches[mIdx + 1].index ?? line.length)
            : line.length;
        const val = line.slice(start, end).replace(/[;,]\s*$/, '').trim();
        storeRawAnswer(Number(cur[1]), val);
      }
      i += 1;
      continue;
    }

    // B2. Compact Part 2 multi-answer line: "10.B 11.A 12.D 13.C" or "10B 11A 12D"
    const compactMcqMatches = [
      ...line.matchAll(/(?:^|[\s,;|])(\d{1,2})\s*[.):\-–—]?\s*([A-D])(?=$|[\s,;|])/gi),
    ];
    if (compactMcqMatches.length >= 2) {
      let appliedMcq = 0;
      for (const m of compactMcqMatches) {
        const n = Number(m[1]);
        const target = resolveQuestionTarget(n, activePart, counts);
        if (target && target.part === 2) {
          if (storeRawAnswer(n, m[2])) appliedMcq += 1;
        }
      }
      if (appliedMcq >= 2) {
        i += 1;
        continue;
      }
    }

    // B3. Compact Part 1 multi-answer line: "1. ĐSĐĐ  2. SĐSĐ  3. ĐĐSĐ"
    const compactTfMatches = [
      ...line.matchAll(/(?:^|[\s,;|])(\d{1,2})\s*[.):\-–—]\s*([ĐDSFT]{4})(?=$|[\s,;|])/gi),
    ];
    if (compactTfMatches.length >= 2) {
      let appliedTf = 0;
      for (const m of compactTfMatches) {
        if (storeRawAnswer(Number(m[1]), m[2])) appliedTf += 1;
      }
      if (appliedTf >= 2) {
        i += 1;
        continue;
      }
    }

    // B3b. Compact Part 3 4-letter shorthand line: "16. BADE  17. CDAF  18. EFAB"
    const compactP3Matches = [
      ...line.matchAll(/(?:^|[\s,;|])(\d{1,2})\s*[.):\-–—]\s*([A-F]{4})(?=$|[\s,;|])/gi),
    ];
    if (compactP3Matches.length >= 2) {
      let appliedP3 = 0;
      for (const m of compactP3Matches) {
        const n = Number(m[1]);
        const target = resolveQuestionTarget(n, activePart, counts);
        if (target && target.part === 3) {
          if (storeRawAnswer(n, m[2])) appliedP3 += 1;
        }
      }
      if (appliedP3 >= 2) {
        i += 1;
        continue;
      }
    }

    // B4. Semicolon-separated list on one line: "21: 9; 22: -2,5; 23: 12" or "16: 1-B, 2-A, 3-D, 4-E; 17: ..."
    if (line.includes(';')) {
      const segs = line.split(';').map((s) => s.trim()).filter(Boolean);
      const allStartWithNum =
        segs.length >= 2 &&
        segs.every((s) => /^(?:Câu|Bài)?\s*\d{1,2}\s*[:.)\-–—]\s*.+$/i.test(s));
      if (allStartWithNum) {
        let appliedSemi = 0;
        for (const seg of segs) {
          const sm = seg.match(/^(?:Câu|Bài)?\s*(\d{1,2})\s*[:.)\-–—]\s*(.+)$/i);
          if (sm && storeRawAnswer(Number(sm[1]), sm[2])) {
            appliedSemi += 1;
          }
        }
        if (appliedSemi >= 2) {
          i += 1;
          continue;
        }
      }
    }

    // Case C: Single question start line (possibly multi-line block: e.g. Câu 1:\na) Đ\nb) S... or Câu 16:\n1-B\n2-A...)
    const singleQMatch = line.match(/^(?:Câu|Bài)\s+(\d{1,2})\s*[:.)\-–—]?\s*(.*)$/i) ??
      line.match(/^(\d{1,2})\s*[:.)\-–—]\s*(.*)$/);
    if (singleQMatch) {
      const qNum = Number(singleQMatch[1]);
      let bodyText = singleQMatch[2].trim();
      const target = resolveQuestionTarget(qNum, activePart, counts);

      // Accumulate subsequent continuation lines (e.g. a) Đ, b) S, 1-B, Ý 1: B, Đáp án: ..., Lời giải: ...)
      let nextIdx = i + 1;
      while (nextIdx < lines.length) {
        const peek = lines[nextIdx];
        if (detectPartHeadingFromLine(peek)) break;
        if (/^(?:Câu|Bài)\s+\d{1,2}\b/i.test(peek)) break;
        // Stop on next numbered question UNLESS we're inside a Part 3 block reading 1..4 matching pairs
        const isNumLine = /^(?:Ý\s*)?(\d{1,2})\s*(?:nối|ghép|<->|->|=>|[:.)\-–—=→])\s*/i.exec(peek);
        if (isNumLine) {
          const peekNum = Number(isNumLine[1]);
          const isPart3PairLine =
            target?.part === 3 &&
            peekNum >= 1 &&
            peekNum <= 4 &&
            /^(?:Ý\s*)?[1-4]\s*(?:nối(?:\s+với)?|ghép(?:\s+với)?|<->|->|=>|[-–—:>=→.)])?\s*[A-F]\b/i.test(peek);
          if (!isPart3PairLine) break;
        }
        if (peek.includes(' | ')) break;
        bodyText = bodyText ? `${bodyText}\n${peek}` : peek;
        nextIdx += 1;
      }

      if (bodyText) {
        storeRawAnswer(qNum, bodyText);
      }
      i = nextIdx;
      continue;
    }

    i += 1;
  }

  return map;
}

function splitExamAndAnswerKeySection(
  normalized: string
): { examBody: string; answerKeyText: string } {
  const lines = normalized.split('\n');
  const offsets: number[] = [];
  let pos = 0;
  for (const line of lines) {
    offsets.push(pos);
    pos += line.length + 1;
  }

  // Count total question headings to ensure we don't split before any questions exist
  const firstQuestionOffset = normalized.search(/(?:^|\n)\s*(?:Câu|Bài)\s+\d+\s*[:.)-]?\s+/i);
  if (firstQuestionOffset === -1) {
    return { examBody: normalized, answerKeyText: '' };
  }

  const strongHeaderRegex =
    /^[-=*_#\s]*(?:BẢNG\s+ĐÁP\s+ÁN|ĐÁP\s+ÁN\s+(?:ĐỀ\s+THI|THAM\s+KHẢO|CHI\s+TIẾT|CHÍNH\s+THỨC|VÀ\s+HƯỚNG\s+DẪN|&\s*LỜI\s+GIẢI|CÁC\s+CÂU|TỔNG\s+HỢP|PHẦN\s+I|VSAT|V-SAT)|HƯỚNG\s+DẪN\s+CHẤM|HƯỚNG\s+DẪN\s+GIẢI\s+CHI\s+TIẾT|LỜI\s+GIẢI\s+CHI\s+TIẾT|ANSWER\s+KEY|KEY\s+ĐÁP\s+ÁN)\b[^\n]*$/i;
  const standaloneAnswerHeaderRegex =
    /^[-=*_#\s]*(?:ĐÁP\s+ÁN|KEY|ANSWERS)\s*[:.\-=*_#\s]*$/i;
  const endMarkerRegex = /^[-=*_~\s]*HẾT[-=*_~\s]*$/i;

  let splitLineIdx = -1;
  let stripEndMarkerIdx = -1;

  for (let idx = 0; idx < lines.length; idx++) {
    if (offsets[idx] <= firstQuestionOffset) continue;
    const trimmed = lines[idx].trim();
    if (!trimmed) continue;

    if (endMarkerRegex.test(trimmed)) {
      stripEndMarkerIdx = idx;
      const tailAfterEnd = lines.slice(idx + 1).join('\n').trim();
      if (tailAfterEnd) {
        const parsed = parseAnswerKeyEntries(tailAfterEnd);
        if (parsed.size >= 2) {
          splitLineIdx = idx;
          break;
        }
      }
      continue;
    }

    if (strongHeaderRegex.test(trimmed)) {
      const tail = lines.slice(idx).join('\n').trim();
      const parsed = parseAnswerKeyEntries(tail);
      if (parsed.size >= 1) {
        splitLineIdx = idx;
        break;
      }
    }

    if (standaloneAnswerHeaderRegex.test(trimmed)) {
      const tail = lines.slice(idx + 1).join('\n').trim();
      const parsed = parseAnswerKeyEntries(tail);
      if (parsed.size >= 2) {
        splitLineIdx = idx;
        break;
      }
    }
  }

  // Fallback: inline compact key at the very end like "Đáp án: 1. ĐSĐĐ 2. SĐSĐ ..." after last question
  if (splitLineIdx === -1) {
    const startSearchIdx = Math.max(0, Math.floor(lines.length * 0.55));
    for (let idx = startSearchIdx; idx < lines.length; idx++) {
      const trimmed = lines[idx].trim();
      if (/^(?:BẢNG\s+ĐÁP\s+ÁN|ĐÁP\s+ÁN|KEY)\s*[:.]\s*\S+/i.test(trimmed)) {
        const tail = lines.slice(idx).join('\n').trim();
        // Ensure there are no full multiple-choice option blocks left in the tail
        const hasNewQuestionOptions = /(?:^|\n)\s*A\.\s+.+\n\s*B\.\s+.+\n\s*C\.\s+/m.test(tail);
        if (!hasNewQuestionOptions) {
          const parsed = parseAnswerKeyEntries(tail);
          if (parsed.size >= 3) {
            splitLineIdx = idx;
            break;
          }
        }
      }
    }
  }

  if (splitLineIdx !== -1) {
    // Also trim any preceding "--- HẾT ---" line right above the answer header
    let bodyEndIdx = splitLineIdx;
    while (bodyEndIdx > 0 && !lines[bodyEndIdx - 1].trim()) {
      bodyEndIdx -= 1;
    }
    if (bodyEndIdx > 0 && endMarkerRegex.test(lines[bodyEndIdx - 1].trim())) {
      bodyEndIdx -= 1;
    }
    const examBody = lines.slice(0, bodyEndIdx).join('\n').trim();
    const answerKeyText = lines.slice(splitLineIdx).join('\n').trim();
    return { examBody, answerKeyText };
  }

  if (stripEndMarkerIdx !== -1) {
    const examBody = lines.slice(0, stripEndMarkerIdx).join('\n').trim();
    return { examBody, answerKeyText: '' };
  }

  return { examBody: normalized, answerKeyText: '' };
}

export function applyAnswerKeyToExam(
  exam: VsatExam,
  answerKeyRawText: string
): { exam: VsatExam; stats: AnswerKeyApplyStats } {
  const updated: VsatExam = JSON.parse(JSON.stringify(exam));
  const counts = {
    part1: updated.part1.length,
    part2: updated.part2.length,
    part3: updated.part3.length,
    part4: updated.part4.length,
  };

  const entries = parseAnswerKeyEntries(answerKeyRawText, counts);
  const appliedNums: number[] = [];
  let part1Applied = 0;
  let part2Applied = 0;
  let part3Applied = 0;
  let part4Applied = 0;

  // Apply Part 1
  updated.part1.forEach((q, idx) => {
    const entry = entries.get(q.number) ?? entries.get(idx + 1);
    if (entry && entry.part === 1 && entry.part1) {
      let changed = false;
      q.statements = q.statements.map((st) => {
        const nextVal = entry.part1?.[st.id];
        if (typeof nextVal === 'boolean') {
          changed = true;
          return { ...st, isTrue: nextVal };
        }
        return st;
      });
      if (entry.explanation && !q.explanation) {
        q.explanation = entry.explanation;
      }
      if (changed) {
        part1Applied += 1;
        appliedNums.push(q.number);
      }
    }
  });

  // Apply Part 2
  updated.part2.forEach((q, idx) => {
    const entry = entries.get(q.number) ?? entries.get(counts.part1 + idx + 1);
    if (entry && entry.part === 2 && entry.part2) {
      q.correctOption = entry.part2;
      if (entry.explanation && !q.explanation) {
        q.explanation = entry.explanation;
      }
      part2Applied += 1;
      appliedNums.push(q.number);
    }
  });

  // Apply Part 3
  updated.part3.forEach((q, idx) => {
    const entry = entries.get(q.number) ?? entries.get(counts.part1 + counts.part2 + idx + 1);
    if (entry && entry.part === 3 && entry.part3) {
      q.correctPairs = {
        ...q.correctPairs,
        ...entry.part3,
      };
      if (entry.explanation && !q.explanation) {
        q.explanation = entry.explanation;
      }
      part3Applied += 1;
      appliedNums.push(q.number);
    }
  });

  // Apply Part 4
  updated.part4.forEach((q, idx) => {
    const entry =
      entries.get(q.number) ?? entries.get(counts.part1 + counts.part2 + counts.part3 + idx + 1);
    if (entry && entry.part === 4 && entry.part4) {
      q.correctAnswer = entry.part4;
      if (entry.explanation && !q.explanation) {
        q.explanation = entry.explanation;
      }
      part4Applied += 1;
      appliedNums.push(q.number);
    }
  });

  appliedNums.sort((a, b) => a - b);

  return {
    exam: updated,
    stats: {
      detectedSection: answerKeyRawText.trim().length > 0,
      totalApplied: part1Applied + part2Applied + part3Applied + part4Applied,
      part1Applied,
      part2Applied,
      part3Applied,
      part4Applied,
      appliedQuestionNumbers: appliedNums,
    },
  };
}

export async function extractAnswerKeyTextFromFile(file: File): Promise<string> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.docx')) {
    return extractTextFromDocx(file);
  }
  if (lower.endsWith('.pdf')) {
    return extractTextFromPdf(file);
  }
  return file.text();
}

interface Part2GroupContext {
  groupTitle?: string;
  groupPrompt?: string;
  groupImage?: string;
}

function parseGroupContextBlock(
  rawLead: string,
  extractEmbeddedImage: (block: string) => { cleanBlock: string; image?: string }
): Part2GroupContext | null {
  if (!rawLead || !rawLead.trim()) return null;
  const { cleanBlock, image } = extractEmbeddedImage(rawLead);
  const rawLines = cleanBlock
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  // Strip standard V-SAT section instruction boilerplate that is not part of the shared passage
  const contentLines = rawLines.filter((line) => {
    if (/^Thí\s+sinh\s+trả\s+lời\s+từ\s+câu/i.test(line)) return false;
    if (/^Mỗi\s+câu\s+hỏi\s+thí\s+sinh\s+chỉ\s+chọn/i.test(line)) return false;
    if (/^(?:PHẦN|Phần)\s+(?:II|2)\b/i.test(line)) return false;
    if (/^(?:TRẮC\s+NGHIỆM|Trắc\s+nghiệm)\s+4\s+lựa\s+chọn/i.test(line)) return false;
    if (/^\(?\s*6\s*câu\b/i.test(line) && line.length < 60) return false;
    return true;
  });

  if (contentLines.length === 0 && !image) {
    return null;
  }

  let groupTitle: string | undefined;
  let groupPrompt: string | undefined;

  if (
    contentLines.length >= 2 &&
    contentLines[0].length <= 180 &&
    /^(?:Sử\s+dụng|Dựa\s+vào|Đọc|Từ|Dùng|Quan\s+sát|Thông\s+tin|Đề\s+dẫn|Ngữ\s+cảnh|Câu\s+chính|Trả\s+lời)\b/i.test(
      contentLines[0]
    )
  ) {
    groupTitle = contentLines[0];
    groupPrompt = contentLines.slice(1).join('\n').trim();
  } else if (contentLines.length > 0) {
    groupPrompt = contentLines.join('\n').trim();
  }

  if (!groupPrompt && !image && !groupTitle) {
    return null;
  }

  return {
    groupTitle,
    groupPrompt,
    groupImage: image,
  };
}

function splitTrailingPart2Group2Context(rawBlock: string): {
  q12Block: string;
  group2Raw: string;
} {
  const lines = rawBlock.split('\n');

  // Locate the line containing option D. / D) (last occurrence in Câu 12)
  let optionDLineIdx = -1;
  for (let i = lines.length - 1; i >= 0; i--) {
    if (/(?:^|\s)\*?\s*D\s*[.)]\s+\S/i.test(lines[i])) {
      optionDLineIdx = i;
      break;
    }
  }
  if (optionDLineIdx === -1 || optionDLineIdx >= lines.length - 1) {
    return { q12Block: rawBlock, group2Raw: '' };
  }

  const explicitGroupHeaderRegex =
    /^(?:Sử\s+dụng|Dựa\s+vào|Đọc|Từ|Dùng|Quan\s+sát|Xét|Cho)\s+(?:thông\s+tin|dữ\s+liệu|dữ\s+kiện|bảng|biểu\s+đồ|hình|đồ\s+thị|đoạn|bài\s+toán)\b|^(?:Đề\s+dẫn|Ngữ\s+cảnh|Thông\s+tin\s+chung|Câu\s+chính|Bài\s+toán\s+chung|Nhóm\s*2)\b|(?:trả\s+lời|dùng\s+cho|áp\s+dụng\s+cho)\s+(?:các\s+)?câu\s*(?:hỏi\s*)?(?:từ\s*)?(?:câu\s*)?13\b/i;

  const q12MetaLineRegex = /^(?:Đáp\s*án|Chọn|Lời\s+giải|Hướng\s+dẫn|Giải)\s*[:.]?/i;

  let splitIdx = -1;

  // Pass 1: Look for an explicit Group 2 context directive after option D
  for (let i = optionDLineIdx + 1; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;
    if (explicitGroupHeaderRegex.test(trimmed)) {
      splitIdx = i;
      break;
    }
  }

  // Pass 2: If no explicit header, check for trailing passage/image after option D & optional Câu 12 answer/explanation
  if (splitIdx === -1) {
    let cursor = optionDLineIdx + 1;
    while (cursor < lines.length) {
      const trimmed = lines[cursor].trim();
      if (!trimmed) {
        cursor += 1;
        continue;
      }
      if (q12MetaLineRegex.test(trimmed)) {
        cursor += 1;
        continue;
      }
      break;
    }

    if (cursor < lines.length) {
      const remainingText = lines.slice(cursor).join('\n').trim();
      const hasEmbeddedImg = /\[\[DOCX_IMG:[^\]]+\]\]/.test(remainingText);
      const nonEmptyRemainingLines = lines
        .slice(cursor)
        .map((l) => l.trim())
        .filter(Boolean);
      const plainLen = remainingText.replace(/\[\[DOCX_IMG:[^\]]+\]\]/g, '').trim().length;

      // Capture if there is an image for Group 2, multiple lines, or a clear lead-in paragraph
      if (hasEmbeddedImg || nonEmptyRemainingLines.length >= 2 || plainLen >= 45) {
        splitIdx = cursor;
      }
    }
  }

  if (splitIdx === -1) {
    return { q12Block: rawBlock, group2Raw: '' };
  }

  return {
    q12Block: lines.slice(0, splitIdx).join('\n').trim(),
    group2Raw: lines.slice(splitIdx).join('\n').trim(),
  };
}

export function parseRawTextToVsatExam(
  rawText: string,
  title = 'Đề thi V-SAT Toán tải lên',
  imageMap?: Record<string, string>
): ParseExamResult {
  const warnings: string[] = [];
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();

  // Separate end-of-file answer key section so it doesn't pollute the last question
  // and can be automatically applied across all 25 questions.
  const { examBody, answerKeyText } = splitExamAndAnswerKeySection(normalized);

  const extractEmbeddedImage = (block: string): { cleanBlock: string; image?: string } => {
    let foundImage: string | undefined;
    const cleanBlock = block
      .replace(/\[\[DOCX_IMG:([^\]]+)\]\]/g, (_match, rId: string) => {
        if (!foundImage && imageMap?.[rId]) {
          foundImage = imageMap[rId];
        }
        return '';
      })
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    return { cleanBlock, image: foundImage };
  };

  const part1: Part1Question[] = [];
  const part2: Part2Question[] = [];
  const part3: Part3Question[] = [];
  const part4: Part4Question[] = [];

  // Split by part headings if present, tracking active part and heading end offset
  const partHeaderRegex =
    /(?:^|\n)\s*(?:PHẦN|Phần)\s+(IV|III|II|I|[1-4])\b[^\n]*/g;
  const questionRegex =
    /(?:^|\n)\s*(?:Câu|Bài)\s+(\d+)\s*[:.)-]?\s+/gi;

  const partMarkers: Array<{ part: 1 | 2 | 3 | 4; index: number; headerEnd: number }> = [];
  let pm: RegExpExecArray | null;
  while ((pm = partHeaderRegex.exec(examBody)) !== null) {
    const token = pm[1].toUpperCase();
    const partNum: 1 | 2 | 3 | 4 =
      token === 'I' || token === '1'
        ? 1
        : token === 'II' || token === '2'
          ? 2
          : token === 'III' || token === '3'
            ? 3
            : 4;
    partMarkers.push({
      part: partNum,
      index: pm.index,
      headerEnd: pm.index + pm[0].length,
    });
  }

  const qMatches: Array<{ qNum: number; index: number; bodyStart: number }> = [];
  let qm: RegExpExecArray | null;
  while ((qm = questionRegex.exec(examBody)) !== null) {
    qMatches.push({
      qNum: Number(qm[1]),
      index: qm.index,
      bodyStart: qm.index + qm[0].length,
    });
  }

  if (qMatches.length === 0) {
    warnings.push(
      'Không tìm thấy đánh số dạng "Câu 1:", "Câu 2:" trong file. Vui lòng kiểm tra định dạng hoặc chỉnh sửa trực tiếp trong trình soạn đề.'
    );
  }

  let prevBlockEnd = 0;
  let pendingPart2Group2Raw = '';

  for (let i = 0; i < qMatches.length; i++) {
    const cur = qMatches[i];
    const nextStart = i + 1 < qMatches.length ? qMatches[i + 1].index : examBody.length;

    // Trim before any next part header inside this slice
    let blockEnd = nextStart;
    for (const marker of partMarkers) {
      if (marker.index > cur.bodyStart && marker.index < blockEnd) {
        blockEnd = marker.index;
      }
    }

    const rawBlock = examBody.slice(cur.bodyStart, blockEnd).trim();
    if (!rawBlock) {
      prevBlockEnd = blockEnd;
      continue;
    }

    // Determine active part from preceding part header, or infer from content
    let detectedPart: 1 | 2 | 3 | 4 | null = null;
    for (const marker of partMarkers) {
      if (marker.index < cur.index) {
        detectedPart = marker.part;
      }
    }
    if (!detectedPart) {
      const previewClean = rawBlock.replace(/\[\[DOCX_IMG:[^\]]+\]\]/g, '').trim();
      detectedPart = inferPartFromBlock(previewClean);
    }

    if (detectedPart === 1 && part1.length < 9) {
      const { cleanBlock: block, image } = extractEmbeddedImage(rawBlock);
      part1.push({ ...parsePart1Block(block, part1.length + 1), image });
    } else if (detectedPart === 2 && part2.length < 6) {
      let effectiveRawBlock = rawBlock;
      let groupContext: Part2GroupContext | null = null;

      // Group 1 (before Câu 10, 11, 12): extract shared context between PHẦN II header and Câu 10
      if (part2.length === 0) {
        let leadStart = prevBlockEnd;
        for (const marker of partMarkers) {
          if (marker.part === 2 && marker.index < cur.index) {
            leadStart = Math.max(leadStart, marker.headerEnd);
          }
        }
        const leadSlice = examBody.slice(leadStart, cur.index).trim();
        groupContext = parseGroupContextBlock(leadSlice, extractEmbeddedImage);
      }

      // End of Group 1 (Câu 12): separate any trailing Group 2 shared context + image after option D
      if (part2.length === 2) {
        const splitRes = splitTrailingPart2Group2Context(rawBlock);
        effectiveRawBlock = splitRes.q12Block;
        if (splitRes.group2Raw) {
          pendingPart2Group2Raw = splitRes.group2Raw;
        }
      }

      // Group 2 (before Câu 13, 14, 15): attach captured shared context + any gap text before Câu 13
      if (part2.length === 3) {
        const gapSlice =
          cur.index > prevBlockEnd ? examBody.slice(prevBlockEnd, cur.index).trim() : '';
        const combinedGroup2Raw = [pendingPart2Group2Raw, gapSlice].filter(Boolean).join('\n').trim();
        groupContext = parseGroupContextBlock(combinedGroup2Raw, extractEmbeddedImage);
        pendingPart2Group2Raw = '';
      }

      const { cleanBlock: block, image } = extractEmbeddedImage(effectiveRawBlock);
      const parsedQ2 = parsePart2Block(block, 9 + part2.length + 1);
      part2.push({
        ...parsedQ2,
        image,
        ...(groupContext?.groupTitle ? { groupTitle: groupContext.groupTitle } : {}),
        ...(groupContext?.groupPrompt ? { groupPrompt: groupContext.groupPrompt } : {}),
        ...(groupContext?.groupImage ? { groupImage: groupContext.groupImage } : {}),
      });
    } else if (detectedPart === 3 && part3.length < 5) {
      const { cleanBlock: block, image } = extractEmbeddedImage(rawBlock);
      part3.push({ ...parsePart3Block(block, 15 + part3.length + 1), image });
    } else if (detectedPart === 4 && part4.length < 5) {
      const { cleanBlock: block, image } = extractEmbeddedImage(rawBlock);
      part4.push({ ...parsePart4Block(block, 20 + part4.length + 1), image });
    }

    prevBlockEnd = blockEnd;
  }

  const recognized = {
    part1: part1.length,
    part2: part2.length,
    part3: part3.length,
    part4: part4.length,
  };

  if (part1.length < 9) {
    warnings.push(`Phần I (Đúng/Sai): nhận diện ${part1.length}/9 câu. Các câu thiếu đã được tạo khung mẫu để bạn bổ sung.`);
    while (part1.length < 9) part1.push(createFallbackPart1(part1.length + 1));
  }
  if (part2.length < 6) {
    warnings.push(`Phần II (Trắc nghiệm): nhận diện ${part2.length}/6 câu. Các câu thiếu đã được tạo khung mẫu để bạn bổ sung.`);
    while (part2.length < 6) part2.push(createFallbackPart2(9 + part2.length + 1));
  }
  // If Group 2 context was captured after Câu 12 but Câu 13 was missing in the file, attach it to fallback Câu 13
  if (pendingPart2Group2Raw && part2[3]) {
    const fallbackGroup2 = parseGroupContextBlock(pendingPart2Group2Raw, extractEmbeddedImage);
    if (fallbackGroup2) {
      part2[3] = {
        ...part2[3],
        ...(fallbackGroup2.groupTitle ? { groupTitle: fallbackGroup2.groupTitle } : {}),
        ...(fallbackGroup2.groupPrompt ? { groupPrompt: fallbackGroup2.groupPrompt } : {}),
        ...(fallbackGroup2.groupImage ? { groupImage: fallbackGroup2.groupImage } : {}),
      };
    }
  }
  if (part3.length < 5) {
    warnings.push(`Phần III (Ghép cột): nhận diện ${part3.length}/5 câu. Các câu thiếu đã được tạo khung mẫu để bạn bổ sung.`);
    while (part3.length < 5) part3.push(createFallbackPart3(15 + part3.length + 1));
  }
  if (part4.length < 5) {
    warnings.push(`Phần IV (Trả lời ngắn): nhận diện ${part4.length}/5 câu. Các câu thiếu đã được tạo khung mẫu để bạn bổ sung.`);
    while (part4.length < 5) part4.push(createFallbackPart4(20 + part4.length + 1));
  }

  let exam: VsatExam = {
    id: `custom-${Date.now()}`,
    title,
    code: `CUSTOM-${String(Date.now()).slice(-4)}`,
    source: 'Nhập từ tệp đề',
    durationMinutes: 90,
    createdAt: new Date().toISOString(),
    isCustom: true,
    part1,
    part2,
    part3,
    part4,
  };

  let answerKeyStats: AnswerKeyApplyStats = {
    detectedSection: false,
    totalApplied: 0,
    part1Applied: 0,
    part2Applied: 0,
    part3Applied: 0,
    part4Applied: 0,
    appliedQuestionNumbers: [],
  };

  if (answerKeyText.trim()) {
    const applied = applyAnswerKeyToExam(exam, answerKeyText);
    exam = applied.exam;
    answerKeyStats = {
      ...applied.stats,
      detectedSection: true,
    };
    if (answerKeyStats.totalApplied === 0) {
      warnings.push(
        'Đã phát hiện mục đáp án ở cuối file nhưng chưa nhận diện được đáp án hợp lệ. Bạn có thể dán lại bảng đáp án ở khung bên dưới.'
      );
    }
  }

  return {
    exam,
    rawText: normalized,
    answerKeyText: answerKeyText || undefined,
    warnings,
    stats: recognized,
    answerKeyStats,
  };
}

export async function parseUploadedExamFile(file: File): Promise<ParseExamResult> {
  const lower = file.name.toLowerCase();
  const baseName = file.name.replace(/\.[^.]+$/, '');

  if (lower.endsWith('.json')) {
    const text = await file.text();
    let parsedRaw: unknown;
    try {
      parsedRaw = JSON.parse(text);
    } catch {
      throw new Error('File JSON không đúng định dạng hoặc bị lỗi cú pháp.');
    }

    const extraWarnings: string[] = [];
    let parsed: Partial<VsatExam>;
    if (Array.isArray(parsedRaw)) {
      const validList = parsedRaw.filter(
        (item): item is Partial<VsatExam> =>
          Boolean(
            item &&
              typeof item === 'object' &&
              Array.isArray((item as Partial<VsatExam>).part1) &&
              Array.isArray((item as Partial<VsatExam>).part2) &&
              Array.isArray((item as Partial<VsatExam>).part3) &&
              Array.isArray((item as Partial<VsatExam>).part4)
          )
      );
      if (validList.length === 0) {
        throw new Error('File JSON chưa đúng cấu trúc 4 phần V-SAT (thiếu part1/part2/part3/part4).');
      }
      parsed = validList[0];
      if (validList.length > 1) {
        extraWarnings.push(
          `File sao lưu này chứa ${validList.length} bộ đề. Trình nhập đề đang mở bộ đề đầu tiên — để khôi phục tất cả cùng lúc, bạn hãy dùng nút "Khôi phục" trong Thư viện đề.`
        );
      }
    } else if (parsedRaw && typeof parsedRaw === 'object') {
      parsed = parsedRaw as Partial<VsatExam>;
    } else {
      throw new Error('File JSON chưa đúng cấu trúc 4 phần V-SAT.');
    }

    if (
      !Array.isArray(parsed.part1) ||
      !Array.isArray(parsed.part2) ||
      !Array.isArray(parsed.part3) ||
      !Array.isArray(parsed.part4)
    ) {
      throw new Error('File JSON chưa đúng cấu trúc 4 phần V-SAT (thiếu part1/part2/part3/part4).');
    }

    const exam: VsatExam = {
      id: `custom-${Date.now()}`,
      ...(parsed.subject ? { subject: normalizeSubject(parsed.subject) } : {}),
      title: parsed.title || baseName,
      code: parsed.code || `JSON-${String(Date.now()).slice(-4)}`,
      source: parsed.source || `Nhập từ ${file.name}`,
      durationMinutes:
        typeof parsed.durationMinutes === 'number' && Number.isFinite(parsed.durationMinutes)
          ? parsed.durationMinutes
          : 90,
      createdAt: new Date().toISOString(),
      isCustom: true,
      part1: parsed.part1,
      part2: parsed.part2,
      part3: parsed.part3,
      part4: parsed.part4,
    };
    return {
      exam,
      rawText: text,
      warnings: extraWarnings,
      stats: {
        part1: exam.part1.length,
        part2: exam.part2.length,
        part3: exam.part3.length,
        part4: exam.part4.length,
      },
      answerKeyStats: {
        detectedSection: false,
        totalApplied: 0,
        part1Applied: 0,
        part2Applied: 0,
        part3Applied: 0,
        part4Applied: 0,
        appliedQuestionNumbers: [],
      },
    };
  }

  if (lower.endsWith('.docx')) {
    const { text, imageMap } = await extractDocxWithImages(file);
    return parseRawTextToVsatExam(text, baseName, imageMap);
  }

  if (lower.endsWith('.pdf')) {
    const extracted = await extractTextFromPdf(file);
    return parseRawTextToVsatExam(extracted, baseName);
  }

  // .txt, .md, .tex
  const text = await file.text();
  return parseRawTextToVsatExam(text, baseName);
}

export const SAMPLE_TXT_TEMPLATE = `PHẦN I. TRẮC NGHIỆM ĐÚNG SAI (9 câu · 6 điểm/câu)

Câu 1: Cho hàm số $y = x^3 - 3x + 2$. Xét tính đúng sai của các mệnh đề sau:
a) Đạo hàm của hàm số là $y' = 3x^2 - 3$.
b) Hàm số đồng biến trên khoảng $(-1; 1)$.
c) Giá trị cực đại của hàm số bằng $4$ tại $x = -1$.
d) Đồ thị cắt trục tung tại điểm $(0; 2)$.

PHẦN II. TRẮC NGHIỆM 4 LỰA CHỌN (6 câu · 6 điểm/câu)

Dựa vào thông tin sau để trả lời các câu 10, 11 và 12:
Cho hàm số $f(x) = 2x + 1$ xác định trên $\\mathbb{R}$.

Câu 10: Giá trị của tích phân $\\int_0^1 f(x)\\,dx$ bằng:
A. $1$
B. $2$
C. $3$
D. $4$

PHẦN III. CÂU HỎI GHÉP CỘT (5 câu · 4 ý ghép 6 đáp án · 1,5 điểm/ý)

Câu 16: Ghép mỗi hàm số ở Cột I với đạo hàm đúng ở Cột II:
Cột I:
1. $y = \\sin 2x$
2. $y = e^{2x}$
3. $y = \\ln(x^2 + 1)$
4. $y = x^3$
Cột II:
A. $2e^{2x}$
B. $2\\cos 2x$
C. $-2\\cos 2x$
D. $\\frac{2x}{x^2 + 1}$
E. $3x^2$
F. $x^2$

PHẦN IV. TRẢ LỜI NGẮN (5 câu · 6 điểm/câu)

Câu 21: Tìm giá trị lớn nhất của hàm số $y = -x^2 + 4x + 5$ trên $\\mathbb{R}$.

--- HẾT ---

BẢNG ĐÁP ÁN
Câu 1: Đ - S - Đ - Đ
Câu 10: B
Câu 16: 1-B, 2-A, 3-D, 4-E
Câu 21: 9
`;

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const safeFilename = filename.replace(/[<>:"/\\|?*\u0000-\u001F]+/g, '-').trim() || 'de-vsat.txt';
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeFilename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
