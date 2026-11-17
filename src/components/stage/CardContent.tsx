import { useMemo } from 'react';
import { renderCardContent } from '../../utils/parser';
export function CardContent({ text, revealed = false }: { text: string; revealed?: boolean }) {
  const html = useMemo(() => renderCardContent(text, { maskCloze: !revealed }), [text, revealed]);
  return <div className="card-content" onClick={event => { const button = (event.target as Element).closest<HTMLButtonElement>('button[data-cloze]'); if (button) { const shown = button.classList.toggle('revealed'); button.setAttribute('aria-pressed', String(shown)); button.setAttribute('aria-label', shown ? 'Hide answer' : 'Reveal hidden answer'); } }} dangerouslySetInnerHTML={{ __html: html }}/>;
}
