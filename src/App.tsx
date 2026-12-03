import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, FocusEvent, MouseEvent, ReactNode } from 'react';
import { useMotionValue } from 'motion/react';
import type { CaseId, Locale } from './types';
import { asset } from './lib/assets';
import { ProjectMedia } from './components/media/ProjectMedia';
import { PreviewParallax } from './components/media/PreviewParallax';
import InteractivePortrait from './components/main/InteractivePortrait';
import { NoOrphans, prepareTypography } from './lib/typography';
import { LocaleBlock, LocaleText } from './components/text/LocaleText';
import PortfolioOverlays, { Resume } from './components/overlays/PortfolioOverlays';
import Onboarding from './components/onboarding/Onboarding';
import TestimonialSlider from './components/main/TestimonialSlider';
import CaseRail from './components/main/CaseRail';
import ProjectCollage from './components/main/ProjectCollage';
import { useCompactLayout } from './lib/useCompactLayout';
import MobileNavigation from './components/main/MobileNavigation';
import SpiritPreview from './components/main/SpiritPreview';
import MobileBrandMarquee from './components/main/MobileBrandMarquee';
import BrandStrip from './components/main/BrandStrip';
import DesktopCaseDeck from './components/main/DesktopCaseDeck';
import SectionPager from './components/main/SectionPager';
import SoundControl from './components/main/SoundControl';
import { mountUiSounds, playUiSound, preloadUiSounds, type UiSound } from './lib/uiSounds';

type Screen = 'about' | CaseId;
type OverlayKind = 'resume' | 'case' | null;

// Temporarily pause all public resume entry points; restore by setting this to true.
const resumeEnabled: boolean = false;

const caseOrder: CaseId[] = ['mozglab', 'spirit', 'future', 'veritas'];

const copy = prepareTypography({
  ru: {
    navAbout: 'Инфа', navCases: 'Кейсы', navResume: 'Резюме', aboutAria: 'Обо мне', casesAria: 'Открыть кейсы', resumeAria: 'Открыть резюме',
    greeting: 'Привет! Я продуктовый и веб дизайнер с 2+\u00a0годами опыта проектирования сложных веб-сценариев для EdTech и FinTech',
    quote: '“Lorem ipsum dolor sit amet consectetur. Pellentesque pretium ut enim at elementum. Eget tortor tempor elementum amet nisi amet vel gravida sed. Ipsum maecenas nec nunc duis morbi non. Lectus sit dolor semper bibendum diam libero.”',
    designer: 'Дизайнер', contactTelegram: 'тг', contactEmail: 'почта', profileName: 'Альбина Тимофеева', testimonialName: 'Кристина', soon: 'Совсем скоро, оформляю', more: 'Больше', moreSoon: 'Больше скоро', onRequest: 'По запросу',
    loading: 'Макеты проекта', togglePreview: 'Макеты', toggleDescription: 'Описание',
    cases: {
    spirit: { name: 'Spirit LBaaS', meta: 'Т-БАНК', description: 'Внутренняя PaaS-платформа, в которой разработчики настраивают публикацию приложений. Я переработала сценарий настройки маршрутов и спроектировала интерфейс ограничения запросов. Изменения вышли в прод', tags: ['PaaS', 'DevEx', 'B2E', 'Web', 'FinTech'] },
    future: { name: 'ИИдеи Будущего', meta: 'LADDER ENJOYERS • 2025', description: 'Образовательная платформа IT-сообщества. Исследовала пользовательские сценарии конкурентов и спроектировала конструктор контестов для обучения школьников программированию', secondParagraph: 'Подготовила UI-kit для frontend-разработчика и варианты интерфейса для тестирования. Среднее время создания контеста сократилось на 11,2%', tags: ['Product design', 'UX research', 'EdTech', 'B2C'] },
      mozglab: { name: 'Мозг.лаб', meta: 'МОЗГ.ЛАБ • 2026', description: 'Платформа для обучения школьников работе с ИИ. Спроектировала онбординг, конструктор курсов и кабинеты ученика, учителя и родителя для рабочего MVP', secondParagraph: 'С командой привлекла 1,8\u00a0млн\u00a0₽ на развитие продукта', tags: ['Product design', 'EdTech', 'B2C / B2B', 'Веб-платформа'] },
    veritas: { name: 'Веритас', meta: 'ВЕРИТАС • 2026', description: 'Сервис предварительной оценки самочувствия. Я спроектировала веб-приложение с анкетой, загрузкой анализов, проверкой распознанных данных и историей результатов', secondParagraph: 'Использовала ИИ для прототипирования, подготовила полный дизайн приложения и лендинга', tags: ['Product design', 'HealthTech', 'AI prototyping'] },
    },
  },
  en: {
    navAbout: 'Info', navCases: 'Case', navResume: 'Resume', aboutAria: 'About me', casesAria: 'Open cases', resumeAria: 'Open resume',
    greeting: 'Hi! I’m a product and web designer with 2+ years of experience designing complex web experiences for EdTech and FinTech',
    quote: '“Lorem ipsum dolor sit amet consectetur. Pellentesque pretium ut enim at elementum. Eget tortor tempor elementum amet nisi amet vel gravida sed. Ipsum maecenas nec nunc duis morbi non. Lectus sit dolor semper bibendum diam libero.”',
    designer: 'Designer', contactTelegram: 'telegram', contactEmail: 'email', profileName: 'Albina Timofeeva', testimonialName: 'Kristina', soon: 'Coming soon — putting the case study together', more: 'More', moreSoon: 'More soon', onRequest: 'On request',
    loading: 'Project mockups', togglePreview: 'Previews', toggleDescription: 'Details',
    cases: {
    spirit: { name: 'Spirit LBaaS', meta: 'T-BANK', description: 'An internal PaaS platform where developers configure application deployment. I redesigned the route configuration flow and designed the rate limiting interface. The changes went live', tags: ['PaaS', 'DevEx', 'B2E', 'Web', 'FinTech'] },
    future: { name: 'Ideas for the Future', meta: 'LADDER ENJOYERS • 2025', description: 'An educational platform for an IT community. I researched competitor user flows and designed a contest builder to teach school students programming', secondParagraph: 'I prepared a UI kit for the frontend developer and interface variants for testing. The average time to create a contest decreased by 11.2%', tags: ['Product design', 'UX research', 'EdTech', 'B2C'] },
      mozglab: { name: 'Mozg.lab', meta: 'MOZG.LAB • 2026', description: 'A platform teaching school students to work with AI. I designed onboarding, a course builder, and student, teacher, and parent dashboards for a working MVP', secondParagraph: 'Together with the team, I raised ₽1.8 million to develop the product', tags: ['Product design', 'EdTech', 'B2C / B2B', 'Web platform'] },
    veritas: { name: 'Veritas', meta: 'VERITAS • 2026', description: 'A service for a preliminary wellbeing assessment. I designed a web app with a questionnaire, lab result uploads, verification of extracted data, and a history of results', secondParagraph: 'I used AI for prototyping and prepared the complete design for the app and landing page', tags: ['Product design', 'HealthTech', 'AI prototyping'] },
    },
  },
} as const);

function ResumeButton({ locale, className, onOpen, children }: {
  locale: Locale; className: string; onOpen: () => void; children: ReactNode;
}) {
  const [hintVisible, setHintVisible] = useState(false);
  const tooltipId = useId();
  const hideHint = () => setHintVisible(false);
  useEffect(() => {
    if (!hintVisible) return;
    window.addEventListener('resize', hideHint);
    window.addEventListener('scroll', hideHint, true);
    const dismiss = (event: PointerEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest('[data-resume-control]')) hideHint();
    };
    document.addEventListener('pointerdown', dismiss);
    return () => {
      window.removeEventListener('resize', hideHint);
      window.removeEventListener('scroll', hideHint, true);
      document.removeEventListener('pointerdown', dismiss);
    };
  }, [hintVisible]);
  return <button type="button" className={`${className} resume-control`} data-resume-control
    aria-label={locale === 'ru' ? 'Резюме' : 'Resume'} aria-disabled={!resumeEnabled || undefined}
    aria-describedby={hintVisible ? tooltipId : undefined} data-hint={hintVisible ? 'true' : 'false'}
    onClick={() => { if (resumeEnabled) onOpen(); else setHintVisible(true); }}
    onMouseEnter={() => { if (!resumeEnabled) setHintVisible(true); }} onMouseLeave={hideHint}
    onFocus={() => { if (!resumeEnabled) setHintVisible(true); }} onBlur={hideHint}
    onKeyDown={(event) => { if (event.key === 'Escape') { hideHint(); event.stopPropagation(); } }}>
    {children}
    {hintVisible && <span className="tooltip" id={tooltipId} role="tooltip"><LocaleText text={locale === 'ru' ? 'Резюме временно недоступно' : 'Resume temporarily unavailable'} locale={locale} /></span>}
  </button>;
}

function Header({ locale, setLocale, screen, onAbout, onCases, onResume }: {
  locale: Locale; setLocale: (locale: Locale) => void; screen: Screen | 'resume';
  onAbout: () => void; onCases: () => void; onResume: () => void;
}) {
  const t = copy[locale];
  return <header className="topbar" aria-label={locale === 'ru' ? 'Основная навигация' : 'Main navigation'}>
    <div className="header-preferences">
      <div className={`locale-switch locale-switch--${locale}`} aria-label={locale === 'ru' ? 'Язык' : 'Language'}>
        {(['ru', 'en'] as const).map((item) => <button className={locale === item ? 'locale-option is-active' : 'locale-option'} key={item} type="button" aria-pressed={locale === item} aria-label={item === 'ru' ? 'Русский' : 'English'} onClick={() => setLocale(item)}><span className={`locale-label locale-label--${item}`}><LocaleText text={item === 'ru' ? 'Рус' : 'Eng'} locale={locale} /></span></button>)}
      </div>
      <SoundControl locale={locale} />
    </div>
    <nav className="primary-nav">
      <button className={`nav-pill ${screen === 'about' ? 'is-active' : ''}`} type="button" onClick={onAbout} aria-label={t.aboutAria} aria-current={screen === 'about' ? 'page' : undefined}><span><LocaleText text={t.navAbout} locale={locale} /></span><span className="nav-pill-icon" aria-hidden="true"><img className="nav-pill-icon-default" src={asset(screen === 'about' ? 'figma/b6393.svg' : 'figma/nav-primary-default.svg')} alt="" /><img className="nav-pill-icon-hover" src={asset('figma/nav-primary-hover.svg')} alt="" /></span></button>
      <button className={`nav-pill ${(screen !== 'about' && screen !== 'resume') ? 'is-active' : ''}`} type="button" onClick={onCases} aria-label={t.casesAria} aria-current={(screen !== 'about' && screen !== 'resume') ? 'page' : undefined}><span><LocaleText text={t.navCases} locale={locale} /></span><span className="nav-pill-icon" aria-hidden="true"><img className="nav-pill-icon-default" src={asset(screen === 'about' || screen === 'resume' ? 'figma/nav-primary-default.svg' : 'figma/b6393.svg')} alt="" /><img className="nav-pill-icon-hover" src={asset('figma/nav-primary-hover.svg')} alt="" /></span></button>
      <ResumeButton className={`nav-pill ${screen === 'resume' ? 'is-active' : ''}`} locale={locale} onOpen={onResume}><span><LocaleText text={t.navResume} locale={locale} /></span><span className="nav-pill-icon" aria-hidden="true"><img className="nav-pill-icon-default" src={asset(screen === 'resume' ? 'figma/b6393.svg' : 'figma/nav-primary-default.svg')} alt="" /><img className="nav-pill-icon-hover" src={asset('figma/nav-primary-hover.svg')} alt="" /></span></ResumeButton>
    </nav>
  </header>;
}

function About({ locale, playbackEnabled, compact, titleRef, onCase, onResume }: { locale: Locale; playbackEnabled: boolean; compact: boolean; titleRef: (node: HTMLHeadingElement | null) => void; onCase: (id: CaseId) => void; onResume: () => void }) {
  const t = copy[locale];
  const projects: Array<{ id: CaseId; file: string; media?: 'iidei-landing' | 'mozglab-landing' | 'veritas-landing' }> = [
    { id: 'future', file: 'card-iidei-landing.png', media: 'iidei-landing' },
    { id: 'spirit', file: '28781.png' },
    { id: 'mozglab', file: 'card-mozglab-landing.png', media: 'mozglab-landing' },
    { id: 'veritas', file: 'card-veritas-landing.png', media: 'veritas-landing' },
  ];
  const mobileProjects: Array<{ id: CaseId; file: string; media?: 'iidei-landing' | 'mozglab-landing' | 'veritas-landing'; ratio: number }> = [
    { id: 'mozglab', file: 'card-mozglab-landing.png', media: 'mozglab-landing', ratio: 1255 / 802 },
    { id: 'spirit', file: '28781.png', ratio: 592 / 668 },
    { id: 'future', file: 'card-iidei-landing.png', media: 'iidei-landing', ratio: 209 / 118 },
    { id: 'veritas', file: 'card-veritas-landing.png', media: 'veritas-landing', ratio: 792 / 415 },
  ];
  return <>
    <main className={`about-layout${compact ? ' is-compact' : ''}`}>
      <section className="profile-card surface">
        <div className="profile-top">
          <div className="profile-heading"><InteractivePortrait className="portrait" alt={t.profileName} playbackEnabled={playbackEnabled} /><div className="profile-identity"><h1 ref={titleRef} tabIndex={compact ? -1 : undefined}><LocaleText text={t.profileName} locale={locale} /></h1>{!compact && <div className="contact-links"><a href="https://t.me/Timofeeva_Albina" target="_blank" rel="noreferrer"><LocaleText text={t.contactTelegram} locale={locale} /></a><a href="mailto:albinatimofeeva11@gmail.com"><LocaleText text={t.contactEmail} locale={locale} /></a></div>}</div></div>
          <p className="intro"><LocaleBlock locale={locale}><NoOrphans>{t.greeting}</NoOrphans></LocaleBlock></p>
        </div>
        {compact && <div className="profile-actions"><div className="contact-links"><a href="https://t.me/Timofeeva_Albina" target="_blank" rel="noreferrer"><LocaleText text={t.contactTelegram} locale={locale} /></a><a href="mailto:albinatimofeeva11@gmail.com"><LocaleText text={t.contactEmail} locale={locale} /></a></div><ResumeButton className="profile-resume" locale={locale} onOpen={onResume}><LocaleText text={t.navResume} locale={locale} /></ResumeButton></div>}
        {!compact && <TestimonialSlider locale={locale} name={t.testimonialName} />}
      </section>
      {compact ? <section id="mobile-projects" className="mobile-projects" aria-label={locale === 'ru' ? 'Кейсы' : 'Cases'} tabIndex={-1}>
        <div className="mobile-project-grid">{mobileProjects.map(({ id, file, media, ratio }) => <button className="mobile-project-card" type="button" key={id} aria-label={`${locale === 'ru' ? 'Открыть кейс' : 'Open case'}: ${t.cases[id].name}`} onClick={() => onCase(id)}>
          <span className="mobile-project-caption"><span><LocaleText text={t.cases[id].name} locale={locale} /></span><img src={asset('figma/nav-primary-default.svg')} alt="" /></span>
          <PreviewParallax className="mobile-project-media" enabled={playbackEnabled} style={{ '--mobile-project-ratio': ratio } as CSSProperties}>
            {id === 'spirit' ? <SpiritPreview /> : media ? <ProjectMedia media={media} poster={`figma/${file}`} playbackEnabled={playbackEnabled} alt="" /> : <img src={asset(`figma/${file}`)} alt="" />}
          </PreviewParallax>
        </button>)}</div>
      </section> : <ProjectCollage projects={projects} locale={locale} caseName={(id) => t.cases[id].name} onCase={onCase} playbackEnabled={playbackEnabled} />}
      {compact && <TestimonialSlider locale={locale} name={t.testimonialName} />}
    </main>
    {compact ? <MobileBrandMarquee locale={locale} onCase={onCase} /> : <BrandStrip locale={locale} onCase={onCase} />}
  </>;
}

function ProjectGallery({ id, locale, range, playbackEnabled = true }: { id: CaseId; locale: Locale; range?: 'hero' | 'remaining'; playbackEnabled?: boolean }) {
  const t = copy[locale];
  const posters: Record<CaseId, Array<{
    file: string;
    media?: 'mozglab-landing' | 'mozglab-dashboard' | 'iidei-landing' | 'iidei-promo' | 'veritas-landing' | 'veritas-login';
    height: string;
    fit: 'fill' | 'crop';
    stroke: 'rgba(32,33,36,.12)' | 'rgba(0,16,36,.12)';
    background?: string;
    crop?: { sy: number; ty: number };
  }>> = {
    spirit: [{ file: 'cdbc0.png', height: '100%', fit: 'fill', stroke: 'rgba(32,33,36,.12)' }],
    future: [
      { file: 'card-iidei-landing.png', media: 'iidei-landing', height: '298px', fit: 'fill', stroke: 'rgba(32,33,36,.12)' },
      { file: 'card-iidei-promo.png', media: 'iidei-promo', height: '298px', fit: 'crop', stroke: 'rgba(32,33,36,.12)', crop: { sy: 1.0000003576278687, ty: -0.00000020793295618659613 } },
    ],
    mozglab: [
      { file: 'card-mozglab-landing.png', media: 'mozglab-landing', height: '330.791px', fit: 'crop', stroke: 'rgba(32,33,36,.12)', crop: { sy: 0.9515335559844971, ty: 0.03059546835720539 } },
      { file: 'card-mozglab-dashboard.png', media: 'mozglab-dashboard', height: '273.209px', fit: 'fill', stroke: 'rgba(0,16,36,.12)', background: '#0d0d11' },
    ],
    veritas: [
      { file: 'card-veritas-landing.png', media: 'veritas-landing', height: '304.679px', fit: 'crop', stroke: 'rgba(32,33,36,.12)', background: '#f1f1f1', crop: { sy: 1.0694719552993774, ty: -0.034735970199108124 } },
      { file: 'card-veritas-login.png', media: 'veritas-login', height: '283.24px', fit: 'crop', stroke: 'rgba(0,16,36,.12)', background: '#f1f1f1', crop: { sy: 1.000000238418579, ty: 0 } },
    ],
  };
  const files = posters[id].map((item, index) => ({ ...item, index })).filter(({ index }) => range === undefined || (range === 'hero' ? index === 0 : index > 0));
  if (!files.length) return null;
  if (id === 'spirit') return <PreviewParallax as="section" enabled={false} className={`gallery-panel gallery-panel--spirit${range ? ` gallery-panel--${range}` : ''}`} aria-label={locale === 'ru' ? `Макет: ${t.cases[id].name}` : `Mockup: ${t.cases[id].name}`}>
    <div className="spirit-backdrop-wrap"><img className="spirit-backdrop" src={asset('figma/cdbc0.png')} alt="" /></div>
    <div className="spirit-empty-frame">
      <img src={asset('figma/spirit-empty-state.svg')} alt={locale === 'ru' ? 'Пустое состояние проекта Spirit LBaaS' : 'Spirit LBaaS project empty state'} />
    </div>
  </PreviewParallax>;
  return <section className={`gallery-panel gallery-panel--${id}${range ? ` gallery-panel--${range}` : ''}`} aria-label={locale === 'ru' ? `Макеты: ${t.cases[id].name}` : `Mockups: ${t.cases[id].name}`}>
    {files.map(({ file, height, fit, stroke, background, crop, index }) => {
      const slotStyle = {
        '--slot-height': height,
        '--slot-ratio': `544 / ${Number.parseFloat(height)}`,
        '--media-stroke': stroke,
        '--media-background': background ?? '#fff',
        '--video-height': crop ? `${100 / crop.sy}%` : '100%',
        '--video-top': crop ? `${-100 * crop.ty / crop.sy}%` : '0%',
      } as CSSProperties & Record<`--${string}`, string | number>;
      return <PreviewParallax as="div" className={`poster-slot poster-slot--${id}`} data-fit={fit} key={file} style={slotStyle} enabled={playbackEnabled}><ProjectMedia media={posters[id][index].media!} poster={`figma/${file}`} playbackEnabled={playbackEnabled} alt={`${t.cases[id].name} — ${locale === 'ru' ? 'макет' : 'mockup'} ${index + 1}`} /></PreviewParallax>;
    })}
  </section>;
}

function CasePage({ id, locale, compact, titleRef, onMore, playbackEnabled = true }: { id: CaseId; locale: Locale; compact: boolean; titleRef: (node: HTMLHeadingElement | null) => void; onMore: (next?: Screen) => void; playbackEnabled?: boolean }) {
  const t = copy[locale];
  const item = t.cases[id];
  const [hintVisible, setHintVisible] = useState(false);
  const [tooltipMaxWidth, setTooltipMaxWidth] = useState<string>();
  const tooltipId = useId();
  const hasRequestAccess = id === 'spirit';
  const showSoon = id !== 'mozglab' && id !== 'spirit';
  const labelSoon = id === 'future';
  const showHint = (button: HTMLButtonElement) => {
    setHintVisible(true);
    if (!compact) {
      setTooltipMaxWidth(undefined);
      return;
    }
    const bounds = button.getBoundingClientRect();
    const center = bounds.left + bounds.width / 2;
    const viewport = button.closest<HTMLElement>('.scene-viewport');
    const viewportBounds = viewport?.getBoundingClientRect();
    const left = viewportBounds?.left ?? 0;
    const right = viewport ? left + viewport.clientWidth : window.innerWidth;
    const maxWidth = 2 * Math.max(0, Math.min(center - left - 12, right - 12 - center));
    setTooltipMaxWidth(`${maxWidth}px`);
  };
  const showTooltip = (event: MouseEvent<HTMLButtonElement> | FocusEvent<HTMLButtonElement>) => showHint(event.currentTarget);
  const hideTooltip = () => {
    setHintVisible(false);
    setTooltipMaxWidth(undefined);
  };
  useEffect(() => {
    if (!compact || !hintVisible) return;
    window.addEventListener('resize', hideTooltip);
    window.addEventListener('scroll', hideTooltip, true);
    return () => {
      window.removeEventListener('resize', hideTooltip);
      window.removeEventListener('scroll', hideTooltip, true);
    };
  }, [compact, hintVisible]);
  const accessStatus = <div className="access-status"><span className="lock-icon"><img src={asset('figma/1f4f8.svg')} alt="" /></span><span><LocaleText text={t.onRequest} locale={locale} /></span></div>;
  const moreControl = <button className={`more-button ${id === 'mozglab' ? 'more-button--mozglab' : ''}`} type="button" data-hint={hintVisible ? 'true' : 'false'} aria-label={labelSoon ? t.moreSoon : t.more} aria-describedby={showSoon && hintVisible ? tooltipId : undefined} onClick={(event) => {
      if (id === 'mozglab') onMore();
      else if (showSoon && compact) showHint(event.currentTarget);
    }} onMouseEnter={showSoon ? showTooltip : undefined} onMouseLeave={showSoon ? hideTooltip : undefined} onFocus={showSoon ? showTooltip : undefined} onBlur={showSoon ? hideTooltip : undefined} title={showSoon ? t.soon : t.more}><LocaleText text={labelSoon ? t.moreSoon : t.more} locale={locale} /><img src={asset('figma/371d6.svg')} alt="" />{showSoon && (!compact || hintVisible) && <span className="tooltip" id={tooltipId} role="tooltip" style={{ '--tooltip-max-width': tooltipMaxWidth } as CSSProperties}><LocaleBlock locale={locale}><NoOrphans>{t.soon}</NoOrphans></LocaleBlock></span>}</button>;
  const heading = <div className={`case-heading-row${id === 'spirit' ? ' case-heading-row--spirit' : ''}`}><div><p className="case-meta"><LocaleText text={item.meta} locale={locale} /></p><h1 ref={titleRef} tabIndex={compact ? -1 : undefined}><LocaleText text={item.name} locale={locale} /></h1></div>
    {hasRequestAccess ? accessStatus : moreControl}
  </div>;
  const description = <div className={`case-description case-description--${id}`}><p><LocaleBlock locale={locale}><NoOrphans>{item.description}</NoOrphans></LocaleBlock></p>{'secondParagraph' in item && <p><LocaleBlock locale={locale}><NoOrphans>{item.secondParagraph}</NoOrphans></LocaleBlock></p>}</div>;
  const balancedTags = compact && item.tags.length === 4 && id !== 'spirit';
  const tagClass = !compact ? 'tag-list' : id === 'spirit' ? 'tag-list tag-list--spirit' : balancedTags ? 'tag-list tag-list--balanced' : 'tag-list tag-list--scroll';
  const tagItems = item.tags.map((tag, index) => <span className="tag" key={index}><span><LocaleText text={tag} locale={locale} /></span></span>);
  const tagContent = balancedTags
    ? <><div className="tag-row">{tagItems.slice(0, 2)}</div><div className="tag-row">{tagItems.slice(2, 4)}</div></>
    : tagItems;
  const tags = <div className={tagClass} {...(compact && item.tags.length === 3 ? { tabIndex: 0, role: 'region', 'aria-label': locale === 'ru' ? 'Теги проекта' : 'Project tags' } : {})}>{tagContent}</div>;
  return <>
    <main className={`case-layout${compact ? ' is-compact' : ''}`}>
      {compact ? <><div className="case-mobile-heading">{heading}</div><ProjectGallery id={id} locale={locale} range="hero" playbackEnabled={playbackEnabled} /><section className="case-info surface"><div className="case-copy">{description}</div>{tags}</section><ProjectGallery id={id} locale={locale} range="remaining" playbackEnabled={playbackEnabled} /></> : <><section className="case-info surface"><div className="case-copy">{heading}{description}</div>{tags}</section><ProjectGallery id={id} locale={locale} playbackEnabled={playbackEnabled} /></>}
    </main>
    {compact && <footer className="case-mobile-footer">
      <button className="case-next-link" type="button" aria-label={`${locale === 'ru' ? 'Открыть кейс' : 'Open case'}: ${t.cases[caseOrder[(caseOrder.indexOf(id) + 1) % caseOrder.length]].name}`} onClick={() => onMore(caseOrder[(caseOrder.indexOf(id) + 1) % caseOrder.length])}><span className="case-next-name"><LocaleText text={t.cases[caseOrder[(caseOrder.indexOf(id) + 1) % caseOrder.length]].name} locale={locale} /></span></button>
    </footer>}
  </>;
}

export default function App() {
  const [locale, setLocale] = useState<Locale>('ru');
  const [screen, setScreen] = useState<Screen>('about');
  const [overlay, setOverlay] = useState<OverlayKind>(null);
  const [onboarding, setOnboarding] = useState(true);
  const [sceneScale, setSceneScale] = useState(1);
  const [navigationRevision, setNavigationRevision] = useState(0);
  const [desktopRequest, setDesktopRequest] = useState<{ id: CaseId; revision: number }>({ id: 'mozglab', revision: 0 });
  const desktopProgress = useMotionValue(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [swipeResume, setSwipeResume] = useState(false);
  const [swipeDirection, setSwipeDirection] = useState(0);
  const compact = useCompactLayout();
  const viewportRef = useRef<HTMLDivElement>(null);
  const mobileScrollRef = useRef<HTMLDivElement>(null);
  const caseTitleRef = useRef<HTMLHeadingElement>(null);
  const aboutTitleRef = useRef<HTMLHeadingElement>(null);
  const pendingFocus = useRef<'case' | 'about' | 'projects' | null>(null);
  const overlayReturnFocus = useRef<HTMLElement | null>(null);
  const previousScreen = useRef<Screen>(screen);
  const swipeSoundIndex = useRef(0);
  useEffect(() => mountUiSounds(), []);
  useEffect(() => { preloadUiSounds(); }, [onboarding]);
  useEffect(() => {
    const onEscape = (event: KeyboardEvent) => {
      if (event.isTrusted && event.key === 'Escape' && menuOpen && !overlay) playUiSound('transition_down');
    };
    document.addEventListener('keydown', onEscape, true);
    return () => document.removeEventListener('keydown', onEscape, true);
  }, [menuOpen, overlay]);
  useEffect(() => {
    if (!compact) setMenuOpen(false);
  }, [compact]);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = locale === 'ru' ? 'Альбина Тимофеева — портфолио' : 'Albina Timofeeva — Portfolio';
    const description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (description) description.content = locale === 'ru'
      ? 'Портфолио Альбины Тимофеевой — продуктовый и веб-дизайнер.'
      : 'Portfolio of Albina Timofeeva, product and web designer.';
  }, [locale]);
  useEffect(() => {
    const node = viewportRef.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      const height = entry.contentRect.height;
      setSceneScale(width <= 1100 ? 1 : Math.min(1, width / 1280, height / 832));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const navigate = (target: Screen, focus: 'case' | 'about' | 'projects' | null = null) => {
    setSwipeDirection(0);
    setSwipeResume(false);
    pendingFocus.current = focus;
    setNavigationRevision((revision) => revision + 1);
    if (!compact && target !== 'about') setDesktopRequest((previous) => ({ id: target, revision: previous.revision + 1 }));
    if (compact && target !== 'about') {
      if (mobileScrollRef.current) mobileScrollRef.current.scrollTop = 0;
    } else if (compact && focus === 'about') {
      if (mobileScrollRef.current) mobileScrollRef.current.scrollTop = 0;
    }
    setScreen(target);
  };
  const showAbout = () => navigate('about', compact ? 'about' : null);
  const showCases = () => {
    if (compact) navigate('about', 'projects');
    else navigate(screen === 'about' ? caseOrder[0] : caseOrder[(caseOrder.indexOf(screen) + 1) % caseOrder.length], null);
  };
  const openResume = () => {
    if (!resumeEnabled) return;
    setSwipeDirection(0);
    setSwipeResume(false);
    overlayReturnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setOverlay('resume');
  };
  const closeOverlay = () => {
    playUiSound('transition_down');
    setOverlay(null);
    requestAnimationFrame(() => overlayReturnFocus.current?.focus({ preventScroll: true }));
  };
  const playSwipeSound = () => {
    const sounds: UiSound[] = ['swipe_01', 'swipe_02', 'swipe_03'];
    const sound = sounds[swipeSoundIndex.current % sounds.length];
    swipeSoundIndex.current += 1;
    playUiSound(sound);
  };
  const swipeSection = (direction: -1 | 1) => {
    if (overlay || onboarding || menuOpen) return;
    const current = swipeResume ? 2 : screen === 'about' ? 0 : 1;
    const next = current + direction;
    if (next < 0 || next > (resumeEnabled ? 2 : 1)) return;
    playSwipeSound();
    setSwipeDirection(direction);
    pendingFocus.current = null;
    if (next === 2) setSwipeResume(true);
    else {
      setSwipeResume(false);
      setScreen(next === 0 ? 'about' : screen === 'about' ? caseOrder[0] : screen);
    }
  };
  const handleUiClick = (event: MouseEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || !event.nativeEvent.isTrusted) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest('[data-sound-control]')) return;
    if (target.matches('.overlay-backdrop') && target === event.currentTarget.querySelector('.overlay-backdrop')) return;
    if (target.matches('.mobile-navigation-dialog') && menuOpen) { playUiSound('transition_down'); return; }
    const control = target.closest<HTMLButtonElement | HTMLAnchorElement>('button, a');
    if (!control || control.matches(':disabled')) return;
    if (control.matches('.resume-control[aria-disabled="true"]') || control.getAttribute('aria-disabled') === 'true') { playUiSound('disabled'); return; }
    if (control.matches('.locale-option, .mobile-locale-control, .overlay-gallery-arrow, .overlay-gallery-dots button')) { playUiSound('select'); return; }
    if (control.matches('.resume-control')) { playUiSound('transition_up'); return; }
    if (control.matches('.overlay-close')) return;
    if (control.matches('.mobile-menu-trigger')) { playUiSound(menuOpen ? 'transition_down' : 'transition_up'); return; }
    if (control.matches('.more-button--mozglab')) { playUiSound('transition_up'); return; }
    if (control.matches('.more-button')) return;
    if (control.matches('.nav-pill:not(.resume-control), .mobile-back-control, .mobile-project-card, .mobile-navigation-project, .project-collage-hit, .rail-collapsed, .rail-item, .project-rail__compact, .project-rail__item, .case-next-link')) { playSwipeSound(); return; }
    playUiSound('button');
  };
  useEffect(() => {
    if (previousScreen.current === screen && pendingFocus.current === null) return;
    previousScreen.current = screen;
    const action = pendingFocus.current;
    pendingFocus.current = null;
    if (!compact || onboarding || overlay || !action) return;
    const frame = requestAnimationFrame(() => {
      if (action === 'case') caseTitleRef.current?.focus({ preventScroll: true });
      else if (action === 'projects') {
        const section = document.querySelector<HTMLElement>('#mobile-projects');
        section?.scrollIntoView({ behavior: 'auto', block: 'start', inline: 'nearest' });
        section?.focus({ preventScroll: true });
      } else if (action === 'about') {
        if (mobileScrollRef.current) mobileScrollRef.current.scrollTop = 0;
        aboutTitleRef.current?.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [screen, compact, onboarding, overlay, navigationRevision]);
  return <div className={`scene-viewport${overlay || onboarding || menuOpen ? ' is-scroll-locked' : ''}`} ref={viewportRef} style={{ '--scene-scale': sceneScale } as CSSProperties} onClick={handleUiClick}>
    <div className={`app-shell${!compact && screen !== 'about' ? ' app-shell--cases' : ''}`} lang={locale}>
    <div className="app-content">
      {compact ? <MobileNavigation menuOpen={menuOpen} onMenuOpenChange={setMenuOpen} screen={screen} locale={locale} setLocale={setLocale} caseNames={{ mozglab: copy[locale].cases.mozglab.name, spirit: copy[locale].cases.spirit.name, future: copy[locale].cases.future.name, veritas: copy[locale].cases.veritas.name }} onProjects={showCases} onCase={(id) => navigate(id, 'case')} /> : <Header locale={locale} setLocale={setLocale} screen={swipeResume ? 'resume' : screen} onAbout={showAbout} onCases={showCases} onResume={openResume} />}
      <SectionPager desktop={!compact} page={swipeResume ? 'resume' : compact ? screen : screen === 'about' ? 'about' : 'cases'} direction={swipeDirection} disabled={Boolean(overlay || onboarding || menuOpen)} scrollRef={mobileScrollRef} onSwipe={swipeSection}>
        {resumeEnabled && swipeResume ? <Resume locale={locale} animateDismiss={compact} close={() => { setSwipeDirection(0); setSwipeResume(false); }} showStickyClose={false} /> : screen === 'about' ? <About locale={locale} playbackEnabled={!onboarding} compact={compact} titleRef={(node) => { aboutTitleRef.current = node; }} onCase={(id) => navigate(id, 'case')} onResume={openResume} /> : compact ? <CasePage key={screen} id={screen} locale={locale} compact titleRef={(node) => { caseTitleRef.current = node; }} onMore={(target) => {
        if (screen === 'mozglab' && target === undefined) {
          overlayReturnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          setOverlay('case');
        } else navigate(target ?? screen, target === 'about' ? 'projects' : 'case');
      }} /> : <DesktopCaseDeck locale={locale} initialCase={screen} request={desktopRequest} disabled={Boolean(overlay || onboarding || menuOpen)} progress={desktopProgress} sceneScale={sceneScale} onActiveChange={(id) => setScreen((current) => current === 'about' ? current : id)} renderCase={(id, playbackEnabled) => <CasePage id={id} locale={locale} compact={false} playbackEnabled={playbackEnabled} titleRef={(node) => { caseTitleRef.current = node; }} onMore={() => {
        if (id === 'mozglab') {
          overlayReturnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          setOverlay('case');
        }
      }} />} />}
      </SectionPager>
    </div>
    {screen !== 'about' && !compact && !swipeResume && <CaseRail locale={locale} active={screen} progress={desktopProgress} onSelect={(id) => navigate(id)} />}
    <PortfolioOverlays kind={!resumeEnabled && overlay === 'resume' ? null : overlay} locale={locale} onClose={closeOverlay} />
    {onboarding && <Onboarding locale={locale} onComplete={() => setOnboarding(false)} />}
    </div>
  </div>;
}
