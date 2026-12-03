import type { CaseId, Locale } from '../../types';
import { asset } from '../../lib/assets';
import './BrandStrip.css';

const brands: Array<{ key: string; source?: string; name: (locale: Locale) => string }> = [
  { key: 'tbank', source: '0c323', name: (locale) => locale === 'ru' ? 'Т-Банк' : 'T-Bank' },
  { key: 'spirit', name: () => 'Spirit' },
  { key: 'ladder', source: '35873', name: () => 'Ladder Enjoyers' },
  { key: 'mozg', source: 'f3350', name: (locale) => locale === 'ru' ? 'Мозг.лаб' : 'Mozg.lab' },
  { key: 'veritas', source: '45b85', name: (locale) => locale === 'ru' ? 'ВЕРИТАС' : 'VERITAS' },
];

export default function BrandStrip({ locale }: { locale: Locale; onCase: (id: CaseId) => void }) {
  return <footer className="brand-strip" aria-label={locale === 'ru' ? 'Клиенты и проекты' : 'Clients and projects'}>
    {brands.map(({ key, source, name }) => <div className={`brand-strip__logo${key === 'spirit' ? ' brand-spirit' : ''}${key === 'veritas' ? ' veritas-brand' : ''}`} key={key}>
      <span className="brand-strip__mark"><img src={asset(`figma/${source ?? '564e3'}.svg`)} alt={key === 'veritas' ? '' : name(locale)} /></span>
      {key === 'veritas' && <span>ВЕРИТАС</span>}
    </div>)}
  </footer>;
}
