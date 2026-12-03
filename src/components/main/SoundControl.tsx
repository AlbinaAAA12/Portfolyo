import type { Locale } from '../../types';
import { LocaleText } from '../text/LocaleText';
import { playUiSound, setSoundEnabled, soundControlLabels, useSoundEnabled } from '../../lib/uiSounds';
import './SoundControl.css';

export default function SoundControl({ locale, compact = false }: { locale: Locale; compact?: boolean }) {
  const enabled = useSoundEnabled();
  const labels = soundControlLabels(locale, enabled);
  const visibleText = compact
    ? (locale === 'ru' ? 'Звук' : 'Sound')
    : locale === 'ru' ? `Звук ${enabled ? 'вкл' : 'выкл'}` : `Sound ${enabled ? 'on' : 'off'}`;
  const toggle = () => {
    const next = !enabled;
    setSoundEnabled(next);
    if (next) playUiSound('toggle_on');
  };
  return <button
    className={`sound-control${compact ? ' sound-control--compact' : ''}${enabled ? '' : ' is-muted'}`}
    data-sound-control
    type="button"
    aria-label={labels.label}
    aria-pressed={enabled}
    title={labels.title}
    onClick={toggle}>
    <LocaleText text={visibleText} locale={locale} />
  </button>;
}
