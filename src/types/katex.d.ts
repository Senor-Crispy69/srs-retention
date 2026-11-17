declare module 'katex' {
  interface RenderOptions { displayMode?: boolean; throwOnError?: boolean; trust?: boolean; strict?: 'ignore' | 'warn' | 'error'; maxExpand?: number; output?: 'html' | 'mathml' | 'htmlAndMathml'; }
  const katex: { renderToString(expression: string, options?: RenderOptions): string };
  export default katex;
}
