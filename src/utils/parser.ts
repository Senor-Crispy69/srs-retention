import katex from 'katex';
import { marked } from 'marked';
const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const allowed = new Set('p br hr strong em del s a ul ol li blockquote pre code h1 h2 h3 h4 h5 h6 table thead tbody tr th td span div button math semantics annotation mrow mi mo mn ms mtext mspace mstyle mfrac msqrt mroot msub msup msubsup mover munder munderover mtable mtr mtd mpadded mphantom menclose svg path line'.split(' '));
export function renderCardContent(source: string, options: { maskCloze?: boolean } = {}): string {
  const nodes: string[] = []; const put = (html: string) => { nodes.push(html); return `SRSNODE${nodes.length-1}TOKEN`; };
  let text = source.replace(/```[\s\S]*?```|`[^`\n]+`/g, code => put(marked.parse(code, { async: false }) as string));
  text = text.replace(/\$\$([\s\S]+?)\$\$|(?<!\\)\$([^$\n]+?)\$/g, (_, block, inline) => put(katex.renderToString(block ?? inline, { displayMode: !!block, throwOnError: false, trust: false, strict: 'ignore', maxExpand: 500, output: 'htmlAndMathml' })));
  text = escape(text);
  text = text.replace(/\{\{c\d+::([\s\S]*?)\}\}|==([^=\n]+)==/g, (_, cloze, blur) => put(`<button type="button" class="cloze ${options.maskCloze === false ? 'revealed' : ''}" data-cloze="true" aria-label="Reveal hidden answer" aria-pressed="${options.maskCloze === false}"><span>${cloze ?? blur}</span></button>`));
  let html = marked.parse(text, { async: false, breaks: true, gfm: true }) as string;
  for (let pass = 0; pass < 3; pass++) html = html.replace(/SRSNODE(\d+)TOKEN/g, (_, index) => nodes[+index] ?? '');
  const document = new DOMParser().parseFromString(html, 'text/html');
  for (const node of Array.from(document.body.querySelectorAll('*'))) {
    if (!allowed.has(node.tagName.toLowerCase())) { node.replaceWith(document.createTextNode(node.textContent ?? '')); continue; }
    for (const attr of Array.from(node.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on') || !/^(class|style|href|title|aria-[\w-]+|data-cloze|type|role|tabindex|xmlns|encoding|display|mathvariant|stretchy|fence|separator|lspace|rspace|minsize|maxsize|accent|accentunder|columnalign|rowspacing|columnspacing|width|height|viewbox|d|fill|stroke|stroke-width|x1|x2|y1|y2|preserveaspectratio)$/.test(name)) node.removeAttribute(attr.name);
      else if (name === 'href' && !/^(https?:|mailto:|#)/i.test(attr.value.trim())) node.removeAttribute(attr.name);
      else if (name === 'style' && /url\s*\(|expression|@import|behavior|javascript/i.test(attr.value)) node.removeAttribute(attr.name);
    }
    if (node.tagName === 'A') { node.setAttribute('target', '_blank'); node.setAttribute('rel', 'noopener noreferrer'); }
  }
  return document.body.innerHTML;
}
export function isTyping(target: EventTarget | null) { return target instanceof Element && !!target.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]'); }
