import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import './SectionPager.css';

type Props = {
  desktop: boolean;
  page: string;
  disabled: boolean;
  scrollRef: RefObject<HTMLDivElement | null>;
  children: ReactNode;
};

const pageOrder: Record<string, number> = {
  about: 0, cases: 1, mozglab: 1, spirit: 2, future: 3, veritas: 4,
};

export default function SectionPager({ desktop, page, disabled, scrollRef, children }: Props) {
  const frameRef = useRef<HTMLDivElement>(null);
  const previousPage = useRef(page);
  const [pageHeight, setPageHeight] = useState(668);
  const reducedMotion = useReducedMotion();
  const changed = previousPage.current !== page;
  const direction = Math.sign((pageOrder[page] ?? 0) - (pageOrder[previousPage.current] ?? 0)) || 1;

  useLayoutEffect(() => {
    previousPage.current = page;
  }, [page]);

  useLayoutEffect(() => {
    const frame = frameRef.current;
    const viewport = frame?.closest('.scene-viewport');
    if (!desktop || !frame || !viewport) return;
    const measure = () => {
      const bounds = frame.getBoundingClientRect();
      const scale = bounds.width / frame.offsetWidth;
      if (scale > 0) setPageHeight(Math.max(668, (window.innerHeight - bounds.top) / scale));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    observer.observe(viewport);
    measure();
    return () => observer.disconnect();
  }, [desktop]);

  return <div ref={frameRef} className={`${desktop ? 'desktop' : 'mobile'}-section-viewport${disabled ? ' is-disabled' : ''}`}>
    <div className="section-pages" style={desktop ? { height: pageHeight } : undefined}>
      <motion.div key={page} ref={scrollRef}
        className={`${desktop ? 'desktop' : 'mobile'}-section-page`}
        initial={changed && !reducedMotion ? { y: direction * 16, opacity: 0 } : false}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: reducedMotion ? 0 : 0.2, ease: [0.32, 0.72, 0, 1] }}>
        <div className={`${desktop ? 'desktop' : 'mobile'}-section-content`}>{children}</div>
      </motion.div>
    </div>
  </div>;
}
