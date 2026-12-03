import type { CaseId, Locale } from '../../types';
import { asset } from '../../lib/assets';
import './MobileBrandMarquee.css';

function BrandGroup({ locale }: { locale: Locale }) {
  return <div className="mobile-brand-marquee__group">
    <div className="mobile-brand-marquee__logo"><span className="mobile-brand-marquee__mark"><img src={asset('figma/0c323.svg')} alt={locale === 'ru' ? 'Т-Банк' : 'T-Bank'} /></span></div>
    <div className="mobile-brand-marquee__logo mobile-brand-marquee__spirit"><img src={asset('figma/564e3.svg')} alt="Spirit" /></div>
    <div className="mobile-brand-marquee__logo"><span className="mobile-brand-marquee__mark"><img src={asset('figma/35873.svg')} alt="Ladder Enjoyers" /></span></div>
    <div className="mobile-brand-marquee__logo"><span className="mobile-brand-marquee__mark"><img src={asset('figma/f3350.svg')} alt={locale === 'ru' ? 'Мозг.лаб' : 'Mozg.lab'} /></span></div>
    <div className="mobile-brand-marquee__logo mobile-brand-marquee__veritas"><span className="mobile-brand-marquee__mark"><img src={asset('figma/45b85.svg')} alt="" /></span><span>ВЕРИТАС</span></div>
  </div>;
}

export default function MobileBrandMarquee({ locale }: { locale: Locale; onCase: (id: CaseId) => void }) {
  return <div className="mobile-brand-marquee" role="group" aria-label={locale === 'ru' ? 'Клиенты и проекты' : 'Clients and projects'}>
    <div className="mobile-brand-marquee__track">
      <BrandGroup locale={locale} />
      <div className="mobile-brand-marquee__copy" aria-hidden="true"><BrandGroup locale={locale} /></div>
      <div className="mobile-brand-marquee__copy" aria-hidden="true"><BrandGroup locale={locale} /></div>
    </div>
  </div>;
}
