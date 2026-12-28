'use client';

import { startTransition, useActionState, useEffect, useRef } from 'react';
import { useFormStatus } from 'react-dom';
import type { State } from '@/app/actions';

type Props = {
  action: (state: State, data: FormData) => Promise<State>;
  children: React.ReactNode;
  className?: string;
  /** Shown after a save that stays on the page. */
  done?: string;
  /** Empty the fields after a successful send. */
  clear?: boolean;
};

/** A form that shows the server's error next to the button and keeps what was typed. */
export function Form({ action, children, className, done, clear }: Props) {
  const [state, run, pending] = useActionState(action, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok && clear) form.current?.reset();
  }, [state, clear]);
  return (
    <form
      ref={form}
      action={run}
      className={className}
      onSubmit={(e) => {
        // React empties a form after its action runs, even on an error. Sending it ourselves avoids that.
        e.preventDefault();
        if (pending) return;
        const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => run(data));
      }}
    >
      <fieldset disabled={pending} className="contents">{children}</fieldset>
      <div role="status" className="empty:hidden">
        {state.error ? <p className="font-semibold text-red">{state.error}</p> : state.ok && done ? <p className="font-semibold">{done}</p> : null}
      </div>
    </form>
  );
}

/** A button for one-tap actions, with an optional "are you sure". */
export function Tap({ confirm, children, ...rest }: React.ComponentProps<'button'> & { confirm?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      {...rest}
      disabled={pending || rest.disabled}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}

/** Fills in the phone's own time zone. */
export function ZoneField() {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.value = Intl.DateTimeFormat().resolvedOptions().timeZone;
  }, []);
  return <input ref={ref} type="hidden" name="timezone" defaultValue="" />;
}
