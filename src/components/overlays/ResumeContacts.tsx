import { useEffect, useId, useRef, useState, type FocusEvent, type PointerEvent } from 'react';
import type { Locale } from '../../types';
import './ResumeContacts.css';

type Contact = {
  label: string;
  href: string;
  action: string;
  copy?: { value: string; label: string };
};

type Feedback = { id: string; status: 'success' | 'error' };

function ContactRow({ contact, locale, active, feedback, copy }: {
  contact: Contact;
  locale: Locale;
  active: string | null;
  feedback: Feedback | null;
  copy: (id: string, value: string) => void;
}) {
  const id = useId();
  const linkId = `${id}-link`;
  const copyId = `${id}-copy`;
  const status = feedback?.id === copyId ? feedback.status : null;
  const feedbackText = status === 'success'
    ? (locale === 'ru' ? 'Скопировано' : 'Copied')
    : status === 'error'
      ? (locale === 'ru' ? 'Не удалось скопировать' : 'Could not copy')
      : '';

  return <div className="resume-contact-row">
    <span className="resume-contact-link-wrap">
      <a className="resume-contact-link" href={contact.href}
        target={contact.href.startsWith('https:') ? '_blank' : undefined}
        rel={contact.href.startsWith('https:') ? 'noreferrer' : undefined}
        data-contact-target={linkId} aria-describedby={`${id}-action`}>{contact.label}</a>
      <span className="resume-contact-tip" id={`${id}-action`} role="tooltip"
        data-visible={active === linkId || undefined}>{contact.action}</span>
    </span>
    {contact.copy && <span className="resume-contact-copy-wrap" data-feedback={status ?? undefined}>
      <button className="resume-contact-copy" type="button" onClick={() => copy(copyId, contact.copy!.value)}
        data-contact-target={copyId} aria-label={contact.copy.label} aria-describedby={`${id}-copy-tip`}>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" stroke="currentColor" />
          <path d="M10.5 3.5a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1" stroke="currentColor" strokeLinecap="round" />
        </svg>
      </button>
      <span className="resume-contact-tip resume-contact-copy-tip" id={`${id}-copy-tip`} role="tooltip"
        data-visible={active === copyId || undefined}>{feedbackText || contact.copy.label}</span>
      <span className="resume-contact-live" role="status" aria-live="polite" aria-atomic="true">{feedbackText}</span>
    </span>}
  </div>;
}

export function ResumeContacts({ locale }: { locale: Locale }) {
  const ru = locale === 'ru';
  const [active, setActive] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const activeRef = useRef<string | null>(null);
  const hoverRef = useRef<string | null>(null);
  const feedbackRef = useRef<Feedback | null>(null);
  const attempt = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    attempt.current += 1;
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const select = (id: string | null) => {
    if (activeRef.current === id) return;
    attempt.current += 1;
    if (timer.current) clearTimeout(timer.current);
    feedbackRef.current = null;
    setFeedback(null);
    activeRef.current = id;
    setActive(id);
  };

  const copy = async (id: string, value: string) => {
    select(id);
    const currentAttempt = ++attempt.current;
    if (timer.current) clearTimeout(timer.current);
    feedbackRef.current = null;
    setFeedback(null);
    let status: Feedback['status'];
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(value);
      status = 'success';
    } catch {
      status = 'error';
    }
    if (currentAttempt !== attempt.current || activeRef.current !== id) return;
    const result = { id, status };
    feedbackRef.current = result;
    setFeedback(result);
    timer.current = setTimeout(() => {
      feedbackRef.current = null;
      setFeedback(null);
      if (hoverRef.current !== id && focusedTarget() !== id) select(null);
    }, 3000);
  };

  const targetId = (target: EventTarget | null) =>
    target instanceof Element ? target.closest<HTMLElement>('[data-contact-target]')?.dataset.contactTarget ?? null : null;
  const focusedTarget = () => {
    const focused = document.activeElement;
    return focused?.matches(':focus-visible') ? targetId(focused) : null;
  };
  const enter = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    const id = targetId(event.target);
    if (!id || id === targetId(event.relatedTarget)) return;
    hoverRef.current = id;
    select(id);
  };
  const leave = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    const id = targetId(event.target);
    if (!id || id !== hoverRef.current || id === targetId(event.relatedTarget)) return;
    hoverRef.current = null;
    if (feedbackRef.current?.id !== id) select(focusedTarget());
  };
  const focus = (event: FocusEvent<HTMLDivElement>) => {
    const id = targetId(event.target);
    if (id && event.target.matches(':focus-visible')) {
      hoverRef.current = null;
      select(id);
    }
  };
  const blur = (event: FocusEvent<HTMLDivElement>) => {
    const id = targetId(event.target);
    if (id && activeRef.current === id && !hoverRef.current && feedbackRef.current?.id !== id) select(null);
  };
  const pointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') {
      hoverRef.current = null;
      select(null);
    }
  };

  const contacts: Contact[] = [
    {
      label: 'albinatimofeeva11@gmail.com', href: 'mailto:albinatimofeeva11@gmail.com',
      action: ru ? 'Написать письмо' : 'Write an email',
      copy: { value: 'albinatimofeeva11@gmail.com', label: ru ? 'Скопировать почту' : 'Copy email' },
    },
    {
      label: 'Telegram: @Timofeeva_Albina', href: 'https://t.me/Timofeeva_Albina',
      action: ru ? 'Открыть Telegram' : 'Open Telegram',
    },
    {
      label: '+7 (950) 984-41-29', href: 'tel:+79509844129',
      action: ru ? 'Позвонить' : 'Call',
      copy: { value: '+79509844129', label: ru ? 'Скопировать номер' : 'Copy phone number' },
    },
  ];
  return <div className="overlay-contact resume-contacts" aria-label={ru ? 'Контакты' : 'Contacts'}
    onPointerOver={enter} onPointerOut={leave} onPointerDown={pointerDown} onFocus={focus} onBlur={blur}>
    {contacts.map(contact => <ContactRow key={contact.href} contact={contact} locale={locale}
      active={active} feedback={feedback} copy={copy} />)}
  </div>;
}
