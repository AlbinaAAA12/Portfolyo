import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import type { Locale } from '../../types';
import { asset } from '../../lib/assets';
import { useSwipe } from '../../lib/useSwipe';
import { useCompactLayout } from '../../lib/useCompactLayout';
import { useSwipeDownDismiss } from '../../lib/useSwipeDownDismiss';
import { NoOrphans, prepareTypography } from '../../lib/typography';
import { ResumeArtwork } from './ResumeArtwork';
import './overlays.css';

type Props = { kind: 'resume' | 'case' | null; locale: Locale; onClose: () => void };

const resumeText = {
  ru: {
    name: 'Альбина Тимофеева', title: 'Продуктовый дизайнер', role: 'Роль', stack: 'Инструменты',
    download: 'Скачать PDF', pdfNote: 'PDF на русском', experience: 'Опыт работы',
    skills: 'Ключевые навыки', education: 'Образование и язык', degree: 'Бакалавриат · 2025–2029',
    university: 'Сибирский федеральный университет', specialty: 'Прикладная информатика в искусстве и интерактивных медиа',
    english: 'Английский — B2', about: 'Обо мне', location: 'Красноярск. Предпочитаю удалённую работу, готова к переезду.',
    aboutText: 'Около 2,5 лет опыта в проектировании веб-интерфейсов. В Т-Банке создавала инструменты для разработчиков, в EdTech — платформы для школьников и учителей.',
    skillItems: ['UX/UI-дизайн', 'Developer Experience (DevEx)', 'Интервью с пользователями', 'Юзабилити-тестирование', 'A/B-тестирование', 'User Flow', 'CJM', 'JTBD', 'Дизайн-системы', 'Интерактивные прототипы'],
    tools: 'Figma, Miro, Framer, Jira, Confluence, HTML-прототипирование с помощью ИИ.',
    jobs: [
      { period: 'Июнь 2026 — октябрь 2026', company: 'Т-Банк · Spirit', role: 'Продуктовый дизайнер', intro: 'Проектировала сценарии публикации приложений на внутренней PaaS-платформе для разработчиков.', bullets: ['Перестроила форму так, чтобы разработчики видели только нужные для выбранного сервиса настройки. На юзабилити-тестах задача занимала на 16% меньше времени, чем раньше.', 'Участвовала в четырёх UX-исследованиях. Вместе с командой анализировала, на каких этапах пользователи сталкивались с трудностями, и дорабатывала интерфейс.', 'Спроектировала интерфейс для управления нагрузкой на сервис без прямых запросов к API. С помощью ИИ собрала интерактивный HTML-прототип и проверила логику формы на тестах.', 'Обновила подсказки и порядок действий в форме. По данным продуктовой аналитики, доля переходов в документацию снизилась с 15% до 9%.', 'Предложила единые правила размещения ссылок на документацию. Провела UX-аудит нескольких сервисов и подготовила руководство для команды дизайн-системы.'] },
      { period: 'Ноябрь 2025 — май 2026', company: 'Мозговая лаборатория', role: 'Продуктовый дизайнер', intro: 'Единственный дизайнер EdTech-стартапа. С нуля спроектировала платформу для обучения школьников работе с ИИ. С командой протестировала MVP в школе Красноярска.', bullets: ['На интервью выяснила, что ученики не знают, с чего начать. Предложила интерактивный онбординг с подсказками. После запуска показатель отказов снизился на 26%.', 'Протестировала с учителями два прототипа конструктора курсов. После внедрения выбранного варианта среднее время создания курса сократилось на 20%.', 'Создала дизайн-систему в Figma с переменными и токенами. Готовила спецификации, разбирала макеты с разработчиками и проводила дизайн-ревью.', 'Участвовала в разработке продуктовой стратегии и подготовила презентацию для заявки. Проект получил грант на 1,8 млн ₽.'] },
      { period: 'Июнь 2024 — октябрь 2025', company: 'LadderEnjoyers', role: 'UX/UI-дизайнер', intro: 'Участвовала в запуске платформы для обучения школьников программированию. Проектировала сайты и CRM-системы для клиентов.', bullets: ['Координировала работу трёх дизайнеров. Распределяла задачи и проводила ревью макетов.', 'Вела проектирование конструктора соревнований по программированию. Вместе с командой проводила UX-исследования со школьниками и студентами.', 'Подготовила UI-кит и лендинг. Команда завершила MVP на две недели раньше срока. В первый месяц к закрытому тестированию присоединились три школы Красноярска.'] },
    ],
  },
  en: {
    name: 'Albina Timofeeva', title: 'Product Designer', role: 'Role', stack: 'Tools',
    download: 'Download PDF', pdfNote: 'PDF in Russian', experience: 'Experience',
    skills: 'Key skills', education: 'Education and language', degree: 'Bachelor’s degree · 2025–2029',
    university: 'Siberian Federal University', specialty: 'Applied Computer Science in Art and Interactive Media',
    english: 'English — B2', about: 'About me', location: 'Krasnoyarsk. I prefer remote work and am open to relocation.',
    aboutText: 'Around 2.5 years of experience designing web interfaces. At T-Bank I created tools for developers, and in EdTech I designed platforms for students and teachers.',
    skillItems: ['UX/UI design', 'Developer Experience (DevEx)', 'User interviews', 'Usability testing', 'A/B testing', 'User Flow', 'CJM', 'JTBD', 'Design systems', 'Interactive prototypes'],
    tools: 'Figma, Miro, Framer, Jira, Confluence, AI-assisted HTML prototyping.',
    jobs: [
      { period: 'June 2026 — October 2026', company: 'T-Bank · Spirit', role: 'Product Designer', intro: 'Designed application publishing workflows on an internal PaaS platform for developers.', bullets: ['Redesigned a form to show developers only the settings relevant to the selected service. In usability tests, the task took 16% less time than before.', 'Participated in four UX studies. With the team, analyzed where users encountered difficulties and refined the interface.', 'Designed an interface for managing service load without direct API requests. Built an interactive HTML prototype with AI assistance and tested the form logic.', 'Updated form hints and the sequence of actions. Product analytics showed that the share of visits to documentation fell from 15% to 9%.', 'Proposed consistent rules for placing documentation links. Audited several services and prepared a guide for the design system team.'] },
      { period: 'November 2025 — May 2026', company: 'Mozgovaya Laboratoriya', role: 'Product Designer', intro: 'The sole designer at an EdTech startup. Designed a platform from scratch to teach school students to work with AI. Tested the MVP with the team at a school in Krasnoyarsk.', bullets: ['Interviews revealed that students did not know where to start. Proposed interactive onboarding with hints. After launch, the bounce rate fell by 26%.', 'Tested two course builder prototypes with teachers. After the selected version was implemented, average course creation time fell by 20%.', 'Created a Figma design system with variables and tokens. Prepared specifications, reviewed designs with developers, and conducted design reviews.', 'Contributed to product strategy and prepared a grant application presentation. The project received a RUB 1.8 million grant.'] },
      { period: 'June 2024 — October 2025', company: 'LadderEnjoyers', role: 'UX/UI Designer', intro: 'Helped launch a platform for teaching school students programming. Designed websites and CRM systems for clients.', bullets: ['Coordinated three designers, assigned tasks, and reviewed designs.', 'Led design of the programming contest builder. Conducted UX research with school and university students alongside the team.', 'Prepared a UI kit and landing page. The team completed the MVP two weeks ahead of schedule. Three Krasnoyarsk schools joined closed testing in the first month.'] },
    ],
  },
} as const;
const caseText = {
  ru: {
    date: 'Мозг.лаб • 2025 — 2026', title: 'EdTech-платформа для обучения школьников работе с нейросетями', tags: ['B2B2C', 'EdTech'], project: 'Проект', role: 'Роль', stack: 'Стек', lead: 'Ведущий продуктовый дизайнер',
    projectText: 'Спроектировала образовательную AI-платформу для 4 ролей с интегрированной средой написания кода, конструктором курсов и системой аналитики — провела продукт от дискавери до рабочего MVP и помогла привлечь инвестиции на развитие',
    stackTags: ['Figma', 'Miro', 'Framer', 'GPT', 'JTBD', 'CJM', 'IA', 'User Flow', 'A/B-тестирование'], contextTitle: 'Контекст', research: 'Исследование', insights: 'Ключевые инсайты',
    contextItems: ['Платформа создавалась как единая среда, где подростки 14–17 лет осваивают ИИ через создание собственных проектов по траектории no-code → low-code → code', 'На старте мы проанализировали 8 прямых и косвенных конкурентов и выявили три системных барьера рынка:', 'Пользовательский. Большинство классических LMS дают сухую теорию без мгновенного результата и требуют базовых навыков программирования уже на входе. Учителя же сталкиваются с нехваткой времени и методической базы для интеграции нейросетей в уроки', 'Продуктовый и монетизационный. Основная платящая аудитория — это родители, однако они не доверяют ИИ и сомневаются в пользе курсов', 'Технический. Практически ни у одного конкурента нет встроенных ИИ-чатов и среды генерации проектов. Требовалось спроектировать интерфейс поверх единого прокси-оркестратора российских моделей, полностью скрыв API-ключи и настройки окружения'],
    researchItems: ['Проведение конкурентного анализа, сегментация аудитории и проработка JTBD и CJM для трёх ключевых ролей (ученик, учитель, родитель)', 'Проектирование информационной архитектуры (IA) и пользовательских сценариев для веб-платформы и маркетингового лендинга', 'Проектирование ключевых модулей: обучающего онбординг-визарда, конструктора курсов (LMS), ИИ-среды создания проектов с Python-sandbox и личных кабинетов всех ролей', 'Проведение A/B-тестирования функционала конструктора курсов и итеративная доработка UX', 'Формирование подробного ТЗ и спёк для команды разработки, сборка инвестиционного питч-дека'],
    insightItems: ['Мгновенный результат для ученика, переход к генерации проекта прямо с дашборда и внутри первых уроков', 'Экономия времени для учителя с помощью уже готовых системных курсов с возможностью копирования (Fork) и быстрой адаптации под класс', 'Прозрачность процессов прямо в родительском кабинете, ценность обучения и прозрачность траты токенов становятся очевидными без лишних объяснений'],
    students: 'Решения для учеников', teachers: 'Решения для учителей', parents: 'Решения для родителей',
    studentText: ['Сократили путь, ученик сразу вовлекается в практику и получает мгновенную помощь от встроенного ИИ-ассистента без ухода на сторонние ресурсы, чтобы подростки не бросали платформу из-за сложной теории до создания первого проекта', 'Коридорные тесты помогли вычистить лишние шаги на старте и упростить онбординг-визард, что снизило Bounce Rate на 26%'],
    teacherText: ['Разделили ежедневный контроль расписания и глубокое управление программами, простая настройка профиля и механики продвижения снизили барьер для педагогов, ускорив наполнение платформы авторским контентом', 'Отсеяв первичные барьеры на коридорках, провели A/B-тест двух вариантов конструктора. В итоге снизили Error Rate и сократили Time on Task на 20%'],
    parentText: ['Родитель видит регулярность занятий и готовые ИИ-проекты ребёнка, которые можно протестировать в один клик. Быстрая связка аккаунтов по коду приглашения убрала трение при семейном онбординге', 'На коридорных проверках и встречах со стейкхолдером именно прозрачность родительского кабинета сняла недоверие к ИИ и стала ключевым аргументом на питче, принёсшем проекту 1,8 млн ₽ инвестиций'],
    gallery: 'Галерея проекта', more: 'Подробнее', close: 'Закрыть',
  },
  en: {
    date: 'Mozg.lab • 2025 — 2026', title: 'EdTech platform teaching school students to work with neural networks', tags: ['B2B2C', 'EdTech'], project: 'Project', role: 'Role', stack: 'Toolkit', lead: 'Lead Product Designer',
    projectText: 'Designed an educational AI platform for 4 roles, with an integrated coding environment, course builder, and analytics system. Took the product from discovery to a working MVP and helped attract investment for its development',
    stackTags: ['Figma', 'Miro', 'Framer', 'GPT', 'JTBD', 'CJM', 'IA', 'User Flow', 'A/B testing'], contextTitle: 'Context', research: 'Research', insights: 'Key insights',
    contextItems: ['The platform was designed as a unified environment where teenagers aged 14–17 learn AI by creating their own projects along a no-code → low-code → code path', 'At the start, we analyzed 8 direct and indirect competitors and identified three systemic barriers in the market:', 'User barrier. Most traditional LMS platforms offer dry theory without an immediate result and require basic programming skills from the outset. Teachers also lack the time and teaching resources to integrate neural networks into lessons', 'Product and monetization barrier. Parents are the main paying audience, yet they do not trust AI and question the value of the courses', 'Technical barrier. Almost none of the competitors offer built-in AI chats or a project generation environment. We needed to design an interface for a unified proxy orchestrator of Russian models, fully hiding API keys and environment settings'],
    researchItems: ['Competitive analysis, audience segmentation, and JTBD and CJM work for three key roles (student, teacher, parent)', 'Designed the information architecture (IA) and user scenarios for the web platform and marketing landing page', 'Designed key modules: a learning onboarding wizard, course builder (LMS), AI project creation environment with a Python sandbox, and personal accounts for all roles', 'A/B-tested the course builder and iteratively refined the UX', 'Prepared a detailed specification and project estimate for the development team, and assembled an investment pitch deck'],
    insightItems: ['Immediate results for students: start generating a project directly from the dashboard and in the first lessons', 'Save teachers time with ready-made system courses that can be forked and quickly adapted for a class', 'Make processes transparent in the parent account so the value of learning and token usage are clear without extra explanation'],
    students: 'Solutions for students', teachers: 'Solutions for teachers', parents: 'Solutions for parents',
    studentText: ['Shortened the path to practice so students engage immediately and get help from the built-in AI assistant without leaving the platform. This helps teenagers stay through the theory and reach their first project', 'Corridor tests helped remove unnecessary onboarding steps and simplify the wizard, reducing Bounce Rate by 26%'],
    teacherText: ['Separated daily schedule oversight from deeper program management. Simple profile setup and promotion tools lowered the barrier for teachers and helped fill the platform with original content faster', 'After removing the initial barriers found in corridor tests, A/B-tested two builder options. This reduced Error Rate and Time on Task by 20%'],
    parentText: ['Parents can see attendance regularity and finished AI projects by their child, which they can try with one click. Linking accounts with an invitation code made family onboarding easier', 'In corridor tests and stakeholder meetings, transparency in the parent account addressed distrust of AI and became a key argument in the pitch that brought RUB 1.8 million in investment'],
    gallery: 'Project gallery', more: 'Learn more', close: 'Close',
  },
} as const;

function Tags({ items }: { items: readonly string[] }) {
  return <div className="overlay-tags">{items.map((item, i) => <span className="overlay-tag" key={`${item}-${i}`}>{item}</span>)}</div>;
}

export function Resume({ locale, close, showStickyClose, animateDismiss = false }: { locale: Locale; close: () => void; showStickyClose: boolean; animateDismiss?: boolean }) {
  const compact = useCompactLayout();
  const copy = locale === 'ru' ? prepareTypography(resumeText.ru) : resumeText.en;
  const [dismissing, setDismissing] = useState(false);
  const dismiss = () => {
    if (dismissing) return;
    if (animateDismiss && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) setDismissing(true);
    else close();
  };
  const swipeDismissRef = useSwipeDownDismiss({ enabled: compact, onDismiss: dismiss });
  return <article ref={swipeDismissRef} className={`overlay-sheet overlay-resume${dismissing ? ' overlay-resume--dismissing' : ''}`} aria-labelledby="overlay-resume-title" onAnimationEnd={(event) => {
    if (event.target === event.currentTarget && event.animationName === 'resume-curtain-close') close();
  }}>
    {showStickyClose && <button className="overlay-close overlay-close-resume-sticky" type="button" onClick={dismiss} aria-label={locale === 'ru' ? 'Закрыть резюме' : 'Close resume'}>×</button>}
    <header className="overlay-resume-header">
      <img className="overlay-avatar" src={asset('figma/f29c3.png')} alt="" />
      <div className="overlay-profile">
        <h1 id="overlay-resume-title">{copy.name}</h1><p className="overlay-profile-title">{copy.title}</p>
      </div>
      <div className="overlay-contact" aria-label={locale === 'ru' ? 'Контакты' : 'Contacts'}>
        <a href="mailto:albinatimofeeva11@gmail.com">albinatimofeeva11@gmail.com</a>
        <a href="https://t.me/Timofeeva_Albina" target="_blank" rel="noreferrer">Telegram: @Timofeeva_Albina</a>
        <a href="tel:+79509844129">+7 (950) 984-41-29</a>
      </div>
      <div className="overlay-download-group">
        <a className="overlay-download" href={asset('resume.pdf')} download="Albina-Timofeeva-resume.pdf">{copy.download}</a>
        {locale === 'en' && <span className="overlay-download-note">{copy.pdfNote}</span>}
      </div>
      <button className="overlay-close overlay-close-resume" type="button" data-primary-resume-close onClick={dismiss} aria-label={locale === 'ru' ? 'Закрыть резюме' : 'Close resume'}>×</button>
    </header>
    <div className="overlay-resume-body">
      <section className="overlay-job-meta"><strong>{copy.about}</strong><div className="overlay-body-copy"><p>{copy.aboutText}</p><p>{copy.location}</p></div></section>
      <section className="overlay-resume-body overlay-resume-experience" aria-label={copy.experience}>
        <h2 className="overlay-resume-section-title">{copy.experience}</h2>
        {copy.jobs.map((job) => <section className="overlay-job" key={job.company}>
          <div className="overlay-job-main"><div className="overlay-job-period"><span>{job.period.split(' — ')[0]}</span><span>— {job.period.split(' — ')[1]}</span></div>
            <div className="overlay-job-details"><h3>{job.company}</h3><div className="overlay-body-copy"><p>{job.role}</p><p>{job.intro}</p><ul>{job.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul></div></div>
          </div>
        </section>)}
      </section>
      <section className="overlay-job-meta"><strong>{copy.skills}</strong><div className="overlay-resume-skills"><Tags items={copy.skillItems} /><p>{copy.tools}</p></div></section>
      <section className="overlay-education">
        <h2 className="overlay-resume-section-title">{copy.education}</h2>
        <div className="overlay-education-degree"><strong>{copy.degree}</strong><div className="overlay-job-details"><h3>{copy.university}</h3><p>{copy.specialty}</p></div></div>
        <div className="overlay-job-meta"><strong>{copy.english}</strong></div>
      </section>
    </div>
    <div className="overlay-resume-art"><ResumeArtwork /></div>
  </article>;
}
type SlideSet = { id: string; label: string; files: readonly string[]; ratio: string };
function Gallery({ set, locale }: { set: SlideSet; locale: Locale }) {
  const [index, setIndex] = useState(0);
  const file = set.files[index];
  const change = (next: number) => setIndex((next + set.files.length) % set.files.length);
  const swipeHandlers = useSwipe({ onSwipeLeft: () => change(index + 1), onSwipeRight: () => change(index - 1) });
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'ArrowLeft') { event.preventDefault(); change(index - 1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); change(index + 1); }
  };
  return <div className="overlay-gallery" aria-label={`${caseText[locale].gallery}: ${set.label}`}>
    <div className="overlay-gallery-image" style={{ aspectRatio: set.ratio }} role="region" aria-roledescription={locale === 'ru' ? 'карусель' : 'carousel'} aria-label={`${set.label}: ${index + 1} / ${set.files.length}`} tabIndex={0} onKeyDown={onKeyDown} {...swipeHandlers}>
      <img src={asset(`figma/${file}`)} alt={`${set.label} ${index + 1} / ${set.files.length}`} />
      {set.files.length > 1 && <><button className="overlay-gallery-arrow overlay-gallery-prev" type="button" onClick={() => change(index - 1)} aria-label={locale === 'ru' ? 'Предыдущее изображение' : 'Previous image'} /><button className="overlay-gallery-arrow overlay-gallery-next" type="button" onClick={() => change(index + 1)} aria-label={locale === 'ru' ? 'Следующее изображение' : 'Next image'} /></>}
    </div>
    {set.files.length > 1 && <div className="overlay-gallery-dots" role="group" aria-label={locale === 'ru' ? 'Выбор изображения' : 'Choose image'}>{set.files.map((_, i) => <button key={i} type="button" className={i === index ? 'is-active' : ''} onClick={() => change(i)} aria-label={`${locale === 'ru' ? 'Изображение' : 'Image'} ${i + 1}`} aria-current={i === index ? 'true' : undefined} />)}</div>}
  </div>;
}

function Case({ locale, close, showStickyClose }: { locale: Locale; close: () => void; showStickyClose: boolean }) {
  const c = locale === 'ru' ? prepareTypography(caseText.ru) : caseText.en;
  const galleries: SlideSet[] = [
    { id: 'overview', label: locale === 'ru' ? 'Обзор платформы' : 'Platform overview', files: ['06560.png', '66a7b.png'], ratio: '808 / 337.068' },
    { id: 'student', label: c.students, files: ['c1fb1.png', 'fb3e6.png'], ratio: '808 / 576.179' },
    { id: 'teacher', label: c.teachers, files: ['5240f.png', 'e3535.png', 'e33d9.png'], ratio: '808 / 576.179' },
    { id: 'parent', label: c.parents, files: ['a8f59.png', 'd6c2c.png'], ratio: '808 / 576.179' },
  ];
  const section = (title: string, children: ReactNode) => <section className="overlay-case-section"><h2>{title}</h2>{children}</section>;
  const galleryById = (id: string) => <Gallery set={galleries.find((item) => item.id === id)!} locale={locale} />;
  return <article className="overlay-sheet overlay-case" aria-labelledby="overlay-case-title">
    {showStickyClose && <button className="overlay-close overlay-close-case-sticky" type="button" onClick={close} aria-label={c.close}>×</button>}
    <button className="overlay-close overlay-close-case" type="button" data-primary-case-close onClick={close} aria-label={c.close}>×</button>
    <div className="overlay-case-intro"><p className="overlay-overline">{c.date}</p><h1 id="overlay-case-title">{c.title}</h1><Tags items={c.tags} /></div>
    <div className="overlay-case-facts"><div className="overlay-fact"><strong>{c.project}</strong><p>{c.projectText}</p></div><div className="overlay-fact"><strong>{c.role}</strong><p>{c.lead}</p></div><div className="overlay-fact"><strong>{c.stack}</strong><Tags items={c.stackTags} /></div></div>
    {section(c.contextTitle, <div className="overlay-case-copy">{c.contextItems.map((p, i) => <p key={p}><NoOrphans>{i > 1 && <b>— </b>}{p}</NoOrphans></p>)}</div>)}
    {section(c.research, <ul className="overlay-case-list">{c.researchItems.map((p) => <li key={p}>{p}</li>)}</ul>)}
    {galleryById('overview')}
    {section(c.insights, <ul className="overlay-case-list">{c.insightItems.map((p) => <li key={p}>{p}</li>)}</ul>)}
    {[['students', c.students, c.studentText, 'student'], ['teachers', c.teachers, c.teacherText, 'teacher'], ['parents', c.parents, c.parentText, 'parent']].map(([id, title, paragraphs, galleryId]) => <section className="overlay-case-section overlay-role-section" key={id as string}><h2>{title as string}</h2><div className="overlay-case-copy"><p>— {(paragraphs as readonly string[])[0]}</p><p>{(paragraphs as readonly string[])[1]}</p></div>{galleryById(galleryId as string)}</section>)}
  </article>;
}

export function PortfolioOverlays({ kind, locale, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [showStickyClose, setShowStickyClose] = useState(false);
  const [closing, setClosing] = useState(false);
  const requestClose = () => {
    if (closing) return;
    if (kind === 'resume' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setClosing(true);
    } else onClose();
  };
  useEffect(() => { setClosing(false); }, [kind]);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !kind) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      if (previouslyFocused?.isConnected) previouslyFocused.focus({ preventScroll: true });
    };
  }, [kind]);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !kind) {
      setShowStickyClose(false);
      return;
    }
    const primaryClose = dialog.querySelector<HTMLElement>(kind === 'resume' ? '[data-primary-resume-close]' : '[data-primary-case-close]');
    if (!primaryClose || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => {
      setShowStickyClose(entry.intersectionRatio < 0.5);
    }, { root: dialog, threshold: [0, 0.5, 1] });
    observer.observe(primaryClose);
    return () => observer.disconnect();
  }, [kind]);
  if (!kind) return null;
  return <dialog ref={dialogRef} className={`overlay-backdrop${kind === 'resume' ? ' overlay-backdrop--resume' : ''}${closing ? ' is-closing' : ''}`} aria-modal="true" aria-labelledby={kind === 'resume' ? 'overlay-resume-title' : 'overlay-case-title'} onCancel={(event) => { event.preventDefault(); requestClose(); }} onClick={(event) => { if (event.target === event.currentTarget) requestClose(); }} onAnimationEnd={(event) => {
    if (event.target === event.currentTarget && event.animationName === 'resume-curtain-close') onClose();
  }}>
    {kind === 'resume' ? <Resume locale={locale} close={requestClose} showStickyClose={showStickyClose} /> : <Case locale={locale} close={requestClose} showStickyClose={showStickyClose} />}
  </dialog>;
}

export default PortfolioOverlays;
