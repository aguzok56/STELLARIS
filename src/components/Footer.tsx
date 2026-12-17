import { STELLARIS_NAV_ITEMS } from '../data/stellarisData';

interface FooterProps {
  onNavigateSection: (sectionId: string) => void;
}

const EXTRA_SECTION_LINKS = [
  { id: 'solar-system', label: 'Солнечная система' },
  { id: 'sky-map', label: 'Звёздная карта' },
  { id: 'cosmic-scales', label: 'Масштабы Вселенной' },
];

export function Footer({ onNavigateSection }: FooterProps) {
  return (
    <footer className="bg-[#050812] py-14 text-[#9BAAC0]">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 border-b border-[#24334A] pb-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <a
              href="#hero"
              onClick={(e) => {
                e.preventDefault();
                onNavigateSection('hero');
              }}
              className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-[0.16em] text-[#F1F5FC] transition-colors hover:text-[#65C7FF] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#65C7FF]"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="9" stroke="#24334A" strokeWidth="1.3" />
                <path
                  d="M12 2.5L13.9 9.6L21 11.5L13.9 13.4L12 20.5L10.1 13.4L3 11.5L10.1 9.6L12 2.5Z"
                  fill="#65C7FF"
                />
                <circle cx="18.5" cy="5.5" r="1.5" fill="#F5C76A" />
              </svg>
              <span>STELLARIS</span>
            </a>

            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#9BAAC0]">
              ВСЕЛЕННАЯ БЕЗ ГРАНИЦ. Демонстрационный образовательный веб-проект, посвящённый
              звёздам, планетам, галактикам, созвездиям и космическим масштабам.
            </p>
          </div>

          <div className="md:col-span-3">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#55E6D0]">
              Разделы
            </p>
            <ul className="mt-4 space-y-2.5 text-sm">
              {STELLARIS_NAV_ITEMS.map((item) => (
                <li key={item.id}>
                  <a
                    href={item.href}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigateSection(item.id);
                    }}
                    className="transition-colors hover:text-[#65C7FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65C7FF]"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-4">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#F5C76A]">
              Интерактивные схемы
            </p>
            <ul className="mt-4 space-y-2.5 text-sm">
              {EXTRA_SECTION_LINKS.map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigateSection(item.id);
                    }}
                    className="transition-colors hover:text-[#65C7FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65C7FF]"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-4 text-xs sm:flex-row sm:items-center">
          <p className="font-mono tracking-[0.14em] text-[#F1F5FC]">
            Исследуй. Открывай. Удивляйся
          </p>
          <p className="text-[#9BAAC0]">
            STELLARIS · Некоммерческий демонстрационный образовательный проект
          </p>
        </div>
      </div>
    </footer>
  );
}
