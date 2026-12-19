'use client';
import { useState } from 'react';
import { Icon } from './icons';

export function PasswordField({ label, name, autoComplete, minLength }: { label: string; name: string; autoComplete: string; minLength?: number }) {
  const [show, setShow] = useState(false);
  return (
    <label>
      {label}
      <span className="pw">
        <input name={name} type={show ? 'text' : 'password'} autoComplete={autoComplete} minLength={minLength} required />
        <button type="button" className="ib" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow((s) => !s)}>
          <Icon name="eye" />
        </button>
      </span>
    </label>
  );
}
