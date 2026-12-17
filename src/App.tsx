import { useCallback, useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { IntroOverlay } from './components/IntroOverlay';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { UniverseSection } from './components/UniverseSection';
import { StarsSection } from './components/StarsSection';
import { GalaxiesSection } from './components/GalaxiesSection';
import { SolarSystemSection } from './components/SolarSystemSection';
import { SkyMapSection } from './components/SkyMapSection';
import { CosmicMysteriesSection } from './components/CosmicMysteriesSection';
import { CosmicScalesSection } from './components/CosmicScalesSection';
import { BlackHolesSection } from './components/BlackHolesSection';
import { AboutSection } from './components/AboutSection';
import { Footer } from './components/Footer';
import { MeteorCursor } from './components/MeteorCursor';
import { LivingUniverseBackground } from './components/LivingUniverseBackground';
import type { StarSystemId } from './utils/expeditionTypes';

const INTRO_STORAGE_KEY = 'stellaris_intro_seen';

function getInitialIntroDone(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.sessionStorage.getItem(INTRO_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function App() {
  const [introDone, setIntroDone] = useState<boolean>(getInitialIntroDone);
  const [isBlackHoleFullscreen, setIsBlackHoleFullscreen] = useState(false);
  const [isSolarExpeditionOpen, setIsSolarExpeditionOpen] = useState(false);
  const [expeditionSystemId, setExpeditionSystemId] = useState<StarSystemId>('solar');
  const isBlackHoleFullscreenRef = useRef(false);
  const isSolarExpeditionOpenRef = useRef(false);
  const pendingScrollSectionRef = useRef<string | null>(null);
  isBlackHoleFullscreenRef.current = isBlackHoleFullscreen;
  isSolarExpeditionOpenRef.current = isSolarExpeditionOpen;

  const handleIntroFinish = useCallback(() => {
    try {
      window.sessionStorage.setItem(INTRO_STORAGE_KEY, '1');
    } catch {
      // Игнорируем ограничения доступа к sessionStorage
    }
    setIntroDone(true);
  }, []);

  const handleSetBlackHoleFullscreen = useCallback(
    (value: boolean | ((prev: boolean) => boolean)) => {
      setIsBlackHoleFullscreen((prev) => {
        const next = typeof value === 'function' ? value(prev) : value;
        if (next) {
          setIsSolarExpeditionOpen(false);
        }
        return next;
      });
    },
    []
  );

  const handleSetSolarExpeditionOpen = useCallback(
    (open: boolean, systemId?: StarSystemId) => {
      if (open) {
        setExpeditionSystemId(systemId ?? 'solar');
        setIsBlackHoleFullscreen(false);
      }
      setIsSolarExpeditionOpen(open);
    },
    []
  );

  useEffect(() => {
    if (isBlackHoleFullscreen || isSolarExpeditionOpen || !pendingScrollSectionRef.current) return;
    const sectionId = pendingScrollSectionRef.current;
    pendingScrollSectionRef.current = null;
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [isBlackHoleFullscreen, isSolarExpeditionOpen]);

  const scrollToSection = useCallback((sectionId: string) => {
    if (isBlackHoleFullscreenRef.current || isSolarExpeditionOpenRef.current) {
      pendingScrollSectionRef.current = sectionId;
      setIsBlackHoleFullscreen(false);
      setIsSolarExpeditionOpen(false);
      return;
    }

    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen text-[#F1F5FC] selection:bg-[#65C7FF] selection:text-[#050812]">
        <LivingUniverseBackground
          paused={!introDone || isBlackHoleFullscreen || isSolarExpeditionOpen}
        />
        <MeteorCursor enabled={introDone && !isSolarExpeditionOpen} />
        {!introDone && <IntroOverlay onFinish={handleIntroFinish} />}

        <Header
          introDone={introDone}
          onNavigateSection={scrollToSection}
          onStartJourney={() => scrollToSection('universe')}
        />

        <main>
          <HeroSection
            introDone={introDone}
            onExploreUniverse={() => scrollToSection('universe')}
            onOpenSkyMap={() => scrollToSection('sky-map')}
          />

          <UniverseSection onJumpToSection={scrollToSection} />
          <StarsSection
            onOpenTrappistExpedition={() =>
              handleSetSolarExpeditionOpen(true, 'trappist-1')
            }
          />
          <GalaxiesSection />
          <SolarSystemSection
            isExpeditionOpen={isSolarExpeditionOpen}
            expeditionSystemId={expeditionSystemId}
            onExpeditionOpenChange={handleSetSolarExpeditionOpen}
          />
          <SkyMapSection />
          <BlackHolesSection
            isFullscreenLab={isBlackHoleFullscreen}
            onSetFullscreenLab={handleSetBlackHoleFullscreen}
            onReturnToEncyclopedia={() => scrollToSection('universe')}
          />
          <CosmicMysteriesSection />
          <CosmicScalesSection />
          <AboutSection
            onOpenSkyMap={() => scrollToSection('sky-map')}
            onExploreTop={() => scrollToSection('hero')}
          />
        </main>

        <Footer onNavigateSection={scrollToSection} />
      </div>
    </MotionConfig>
  );
}

export default App;
