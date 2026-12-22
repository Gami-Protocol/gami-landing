import { useEffect, useState, type FormEvent } from 'react';
import { parseTarget, targetHref } from '../lib/gamify/request';
import { navigate } from '../lib/router';

/** The one box. A link or a few words in, a shareable page of quests out. */
export function GamifyBox({ initial = '', id = 'gamify-input' }: { initial?: string; id?: string }) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState(false);
  useEffect(() => setValue(initial), [initial]);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const target = parseTarget(value);
    if (!target) return setError(true);
    navigate(targetHref(target));
  }

  return (
    <form className="gbox" onSubmit={onSubmit} noValidate>
      <label className="fld" htmlFor={id}>Paste a link, or say what it is</label>
      <div className="gbox-row">
        <input
          id={id}
          className="inp"
          value={value}
          placeholder="yoursite.com or my running club"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          aria-invalid={error}
          aria-describedby={error ? `${id}-e` : undefined}
          onChange={(e) => {
            setValue(e.target.value);
            setError(false);
          }}
        />
        <button type="submit" className="btn">Gamify it</button>
      </div>
      {error && <p className="err" id={`${id}-e`} role="alert">Enter a public web address, such as yoursite.com, or a few words.</p>}
    </form>
  );
}
