import { useEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { STELLARIS_NAV_ITEMS } from '../data/stellarisData';

interface HeaderProps {
  introDone: boolean;
  onNavigateSection: (sectionId: string) => void;
  onStartJourney: () => void;
}

export function Header({
  introDone,
  onNavigateSection,
  onStartJourney,
}: HeaderProps) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const toggleBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 24);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
        toggleBtnRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const handleNavClick = (sectionId: string) => {
    setMobileMenuOpen(false);
    onNavigateSection(sectionId);
  };

  const handleStartClick = () => {
    setMobileMenuOpen(false);
    onStartJourney();
  };

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 h-16 transition-all duration-500 ${
        introDone ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2'
      } ${
        isScrolled || mobileMenuOpen
          ? 'border-b border-[#24334A] bg-[#050812]/88 backdrop-blur-md'
          : 'border-b border-transparent bg-transparent'
      }`}
    >
      <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
        {/* Логотип STELLARIS */}
        <a
          href="#hero"
          onClick={(e) => {
            e.preventDefault();
            handleNavClick('hero');
          }}
          className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 rounded-sm py-1 font-display text-lg font-bold tracking-[0.16em] text-[#F1F5FC] transition-colors hover:text-[#65C7FF] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#65C7FF]"
          aria-label="STELLARIS — на главную"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <circle cx="12" cy="12" r="9" stroke="#24334A" strokeWidth="1.3" />
            <path
              d="M12 2.5L13.9 9.6L21 11.5L13.9 13.4L12 20.5L10.1 13.4L3 11.5L10.1 9.6L12 2.5Z"
              fill="#65C7FF"
            />
            <circle cx="18.5" cy="5.5" r="1.5" fill="#F5C76A" />
          </svg>
          <span>STELLARIS</span>
        </a>

        {/* Навигационные ссылки */}
        <nav aria-label="Основная навигация" className="hidden items-center gap-5 lg:flex">
          {STELLARIS_NAV_ITEMS.map((item) => (
            <a
              key={item.id}
              href={item.href}
              onClick={(e) => {
                e.preventDefault();
                handleNavClick(item.id);
              }}
              className="whitespace-nowrap shrink-0 rounded-sm py-1 text-sm font-medium text-[#9BAAC0] transition-colors duration-150 hover:text-[#F1F5FC] hover:underline hover:decoration-[#65C7FF] hover:underline-offset-8 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#65C7FF]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Справа: кнопка «Начать путешествие» и мобильное меню */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleStartClick}
            className="hidden min-h-[38px] cursor-pointer items-center whitespace-nowrap shrink-0 rounded-md border border-[#65C7FF]/55 bg-[#101A2D]/80 px-4 py-2 text-xs font-semibold text-[#65C7FF] transition-colors duration-150 hover:border-[#65C7FF] hover:bg-[#65C7FF] hover:text-[#050812] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65C7FF] sm:inline-flex"
          >
            Начать путешествие
          </button>

          <button
            ref={toggleBtnRef}
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="stellaris-mobile-nav"
            aria-label={mobileMenuOpen ? 'Закрыть меню навигации' : 'Открыть меню навигации'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-[#24334A] bg-[#090F1E]/90 text-[#F1F5FC] transition-colors hover:border-[#65C7FF] hover:text-[#65C7FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65C7FF] lg:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Мобильное меню */}
      {mobileMenuOpen && (
        <div
          id="stellaris-mobile-nav"
          className="border-b border-[#24334A] bg-[#050812]/98 px-4 pb-6 pt-3 shadow-2xl lg:hidden"
        >
          <nav aria-label="Мобильная навигация" className="flex flex-col gap-1">
            {STELLARIS_NAV_ITEMS.map((item) => (
              <a
                key={item.id}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  handleNavClick(item.id);
                }}
                className="flex min-h-[44px] items-center rounded-md px-3 text-base font-medium text-[#F1F5FC] transition-colors hover:bg-[#101A2D] hover:text-[#65C7FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65C7FF]"
              >
                {item.label}
              </a>
            ))}
            <div className="mt-3 border-t border-[#24334A] pt-3">
              <button
                type="button"
                onClick={handleStartClick}
                className="flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-md bg-[#65C7FF] px-4 py-2.5 text-sm font-semibold text-[#050812] transition-colors hover:bg-[#55E6D0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65C7FF]"
              >
                Начать путешествие
              </button>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
