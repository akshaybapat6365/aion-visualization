import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';

import { getIdeas, searchIdeas } from '../../data/ideas';

const MOST = 6;

/** Finds an idea while one types. The stars that fit light up in the chart. */
export default function IdeaSearch({ onFind, onChoose }: { onFind: (ids: readonly string[] | null) => void; onChoose: (id: string) => void }) {
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const results = useMemo(() => searchIdeas(text), [text]);
  const shown = results.slice(0, MOST);
  const looking = open && text.trim().length > 0;

  useEffect(() => {
    onFind(looking ? results.map((idea) => idea.id) : null);
  }, [looking, results, onFind]);

  const choose = (idea: string): void => {
    setText('');
    setOpen(false);
    field.current?.blur();
    onChoose(idea);
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      setText('');
      setOpen(false);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (looking && shown[active]) choose(shown[active].id);
    } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && shown.length) {
      event.preventDefault();
      setOpen(true);
      setActive((active + (event.key === 'ArrowDown' ? 1 : shown.length - 1)) % shown.length);
    }
  };

  return (
    <div className="ideas__search">
      <label className="sr-only" htmlFor={`${id}field`}>
        Find an idea
      </label>
      <div className="ideas__field">
        <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false">
          <circle cx="8.5" cy="8.5" r="5.5" />
          <path d="M12.7 12.7 17.5 17.5" />
        </svg>
        <input
          ref={field}
          id={`${id}field`}
          type="text"
          role="combobox"
          inputMode="search"
          enterKeyHint="go"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="Find an idea"
          aria-expanded={looking}
          aria-controls={`${id}list`}
          aria-autocomplete="list"
          aria-activedescendant={looking && shown[active] ? `${id}${shown[active].id}` : undefined}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
        />
      </div>
      <ul id={`${id}list`} className="ideas__results" role="listbox" aria-label="Ideas that fit" hidden={!looking || !shown.length}>
        {shown.map((idea, index) => (
          <li
            key={idea.id}
            id={`${id}${idea.id}`}
            role="option"
            aria-selected={index === active}
            onPointerDown={(event) => event.preventDefault()}
            onPointerMove={() => setActive(index)}
            onClick={() => choose(idea.id)}
          >
            <span className="ideas__result-name">{idea.name}</span>
            <span className="ideas__result-short">{idea.short}</span>
          </li>
        ))}
      </ul>
      {looking && !shown.length && (
        <p className="ideas__results ideas__results--none">No idea fits. All {getIdeas().length} stand in the list below.</p>
      )}
      <p className="sr-only" role="status">
        {looking ? `${results.length} of ${getIdeas().length} ideas fit` : ''}
      </p>
    </div>
  );
}
