import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookMarked,
  BookOpen,
  CalendarCheck2,
  Droplets,
  Gamepad2,
  Menu,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { FaspolProcessAnim } from '../components/FaspolProcessAnim';
import { GlossarySection } from '../components/GlossarySection';
import { PlasticSortGame } from '../components/PlasticSortGame';
import { PolymerEncyclopedia } from '../components/PolymerEncyclopedia';
import { QuickComparisonTable } from '../components/QuickComparisonTable';
import { ThemeToggle } from '../components/shared/ThemeToggle';
import { useBsbPlatform } from '../context/BsbPlatformContext';
import { POLYMER_GUIDES } from '../data/educationData';
import { Link, useRouter, useSearchParams } from '../lib/router';

type WorkspaceTab = 'play' | 'encyclopedia' | 'glossary';

const READ_IDS_STORAGE_KEY = 'bsb_edukasi_read_ids_v1';

export default function EdukasiPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { userProfile, demoMode } = useBsbPlatform();

  const tabParam = searchParams.get('tab');
  const guideParam = searchParams.get('guide');
  const termParam = searchParams.get('term');

  const [activeTab, setActiveTab] = useState<WorkspaceTab>(() => {
    if (tabParam === 'encyclopedia' || guideParam) return 'encyclopedia';
    if (tabParam === 'glossary' || termParam) return 'glossary';
    return 'play';
  });
  const [selectedPolymerId, setSelectedPolymerId] = useState<string | null>(
    guideParam ?? null,
  );
  const [focusGamePolymerId, setFocusGamePolymerId] = useState<string | null>(null);
  const [highlightedGlossaryId, setHighlightedGlossaryId] = useState<string | null>(
    termParam ?? null,
  );
  const [returnContextLabel, setReturnContextLabel] = useState<string | null>(null);
  const [readIds, setReadIds] = useState<string[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    try {
      const savedRead = window.localStorage.getItem(READ_IDS_STORAGE_KEY);
      if (savedRead) {
        const parsed = JSON.parse(savedRead);
        if (Array.isArray(parsed)) {
          setReadIds(parsed.filter((x): x is string => typeof x === 'string'));
        }
      }
    } catch {
      // ignore storage failure
    }
  }, []);

  useEffect(() => {
    if (guideParam) {
      setSelectedPolymerId(guideParam);
      setActiveTab('encyclopedia');
    } else if (termParam) {
      setHighlightedGlossaryId(termParam);
      setActiveTab('glossary');
    } else if (
      tabParam === 'play' ||
      tabParam === 'encyclopedia' ||
      tabParam === 'glossary'
    ) {
      setActiveTab(tabParam);
    }
  }, [tabParam, guideParam, termParam]);

  const markPolymerRead = useCallback((id: string) => {
    setReadIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      try {
        window.localStorage.setItem(READ_IDS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleOpenPortal = () => {
    if (userProfile?.role === 'admin' || userProfile?.role === 'sekretaris') {
      router.push('/admin');
      return;
    }
    if (userProfile?.role === 'perumahan' || demoMode === 'perumahan') {
      router.push('/perumahan');
      return;
    }
    if (userProfile?.role === 'pembeli' || demoMode === 'buyer') {
      router.push('/pembeli');
      return;
    }
    router.push('/masuk');
  };

  const scrollToWorkspace = () => {
    const el = document.getElementById('workspace-edukasi');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleOpenPolymerDetail = useCallback(
    (polymerId: string, fromContext?: string) => {
      setSelectedPolymerId(polymerId);
      markPolymerRead(polymerId);
      setReturnContextLabel(fromContext ?? null);
      setActiveTab('encyclopedia');
      scrollToWorkspace();
    },
    [markPolymerRead],
  );

  const handleOpenGlossaryTerm = useCallback((termId: string) => {
    setHighlightedGlossaryId(termId);
    setActiveTab('glossary');
    scrollToWorkspace();
    window.setTimeout(() => {
      const el = document.getElementById(`glossary-${termId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 80);
  }, []);

  const handleReturnFromDetail = useCallback(() => {
    setReturnContextLabel(null);
    setActiveTab('play');
    scrollToWorkspace();
  }, []);

  const handlePlayGameForGuide = useCallback((guideId?: string) => {
    setFocusGamePolymerId(guideId ?? null);
    setReturnContextLabel(null);
    setActiveTab('play');
    scrollToWorkspace();
  }, []);

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[var(--bg)] text-[var(--text-primary)]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-[var(--surface)] border-b border-[var(--border)]">
        <div className="mx-auto max-w-[1200px] px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <Link
            href="/"
            className="font-display text-xs sm:text-base uppercase tracking-tight text-[var(--text-primary)] truncate min-w-0"
          >
            Bank Sampah Banjarnegara
          </Link>

          <nav className="hidden lg:flex items-center gap-2 shrink-0">
            <Link href="/" className="nav-box-item">
              Beranda
            </Link>
            <Link
              href="/edukasi"
              className="nav-box-item-active"
            >
              Edukasi &amp; Game
            </Link>
            <Link href="/#katalog" className="nav-box-item">
              Katalog
            </Link>
            <Link href="/#setoran" className="nav-box-item">
              Setor Plastik
            </Link>
            <Link href="/#booking" className="nav-box-item">
              Kunjungan
            </Link>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <ThemeToggle compact />
            <button
              type="button"
              onClick={handleOpenPortal}
              className="px-2.5 sm:px-4 py-1.5 cprep-btn-primary text-[11px] sm:text-xs whitespace-nowrap shrink-0 cursor-pointer"
            >
              {userProfile ? 'Buka Portal →' : 'Portal Masuk →'}
            </button>
            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden p-1.5 cprep-btn-secondary cursor-pointer shrink-0"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Navigasi Mobile"
            className="lg:hidden border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 flex flex-col gap-2 font-ui text-xs uppercase"
          >
            <Link
              href="/"
              onClick={() => setMobileMenuOpen(false)}
              className="nav-box-item w-full justify-start"
            >
              Beranda
            </Link>
            <Link
              href="/edukasi"
              onClick={() => setMobileMenuOpen(false)}
              className="nav-box-item-active w-full justify-start"
            >
              Edukasi &amp; Game
            </Link>
            <Link
              href="/#katalog"
              onClick={() => setMobileMenuOpen(false)}
              className="nav-box-item w-full justify-start"
            >
              Katalog
            </Link>
            <Link
              href="/#setoran"
              onClick={() => setMobileMenuOpen(false)}
              className="nav-box-item w-full justify-start"
            >
              Setor Plastik
            </Link>
            <Link
              href="/#booking"
              onClick={() => setMobileMenuOpen(false)}
              className="nav-box-item w-full justify-start"
            >
              Kunjungan
            </Link>
          </nav>
        )}
      </header>

      <main className="flex-1">
        {/* Hero Header */}
        <section className="border-b border-[var(--border)] py-12 md:py-16 bg-[var(--bg)]">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 font-ui font-semibold text-xs uppercase tracking-[0.04em] raw-link"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Kembali ke Beranda BSB</span>
              </Link>
              <span className="px-3 py-1 rounded-md bg-[var(--surface-strong)] text-[var(--accent-text)] border border-[var(--border)] font-ui text-xs font-semibold uppercase">
                Progres Bacaan:{' '}
                <span className="font-mono tabular-nums font-bold">
                  {readIds.length}/{POLYMER_GUIDES.length}
                </span>
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-7 space-y-5">
                <div>
                  <p className="font-ui text-xs uppercase tracking-[0.08em] font-semibold text-[var(--accent-text)] mb-2">
                    Pusat Edukasi Sirkular · Desa Kasilib, Wanadadi
                  </p>
                  <h1 className="font-display text-3xl sm:text-5xl text-[var(--text-primary)] leading-[1.02] uppercase text-balance">
                    Edukasi Pilah Plastik &amp; Reaktor FASPOL
                  </h1>
                  <p className="text-sm sm:text-base text-[var(--text-muted)] mt-3 leading-relaxed max-w-2xl">
                    Pelajari arti istilah seperti <strong>PP</strong>,{' '}
                    <strong>HDPE</strong>, <strong>LDPE</strong>, <strong>PET</strong>,
                    dan <strong>PVC</strong> dalam bahasa sehari-hari, jalankan simulasi
                    mesin Fast Pyrolysis (FASPOL), dan uji pemahaman lewat mini-game
                    pilah plastik.
                  </p>
                </div>

                {/* Quick Jump Buttons to Popular Reading Pages */}
                <div className="pt-1 space-y-2">
                  <span className="font-display text-xs uppercase tracking-[0.06em] text-[var(--text-primary)] block">
                    Mulai Baca Istilah Populer:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {['pp', 'hdpe', 'ldpe', 'pet', 'pvc'].map((pid) => {
                      const guide = POLYMER_GUIDES.find((g) => g.id === pid);
                      if (!guide) return null;
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => handleOpenPolymerDetail(pid)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 cprep-btn-secondary text-xs cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>
                            {guide.acronym} ({guide.codeNumber})
                          </span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => handleOpenGlossaryTerm('faspol')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 cprep-btn-primary text-xs cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <BookMarked className="w-3.5 h-3.5" />
                      <span>Kamus Istilah FASPOL</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-5 cprep-card-elevated">
                  <div className="flex items-center gap-2 font-ui text-xs uppercase font-bold text-[var(--text-secondary)]">
                    <Award className="w-4 h-4 shrink-0 text-[var(--accent-text)]" />
                    <span>Mutu Bahan Bakar</span>
                  </div>
                  <p className="font-mono text-3xl font-bold text-[var(--text-primary)] mt-2 tabular-nums">
                    CN 54
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-1.5 leading-snug">
                    Cetane Number setara solar, riset BRIN &amp; Baperlitbang
                  </p>
                </div>

                <div className="p-5 cprep-card-elevated">
                  <div className="flex items-center gap-2 font-ui text-xs uppercase font-bold text-[var(--text-secondary)]">
                    <Droplets className="w-4 h-4 shrink-0 text-[var(--accent-text)]" />
                    <span>Rendemen</span>
                  </div>
                  <p className="font-mono text-3xl font-bold text-[var(--text-primary)] mt-2 tabular-nums">
                    75–85 L
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-1.5 leading-snug">
                    Output Petasol per 100 kg plastik kering PP / HDPE / PE
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Workspace */}
        <section id="workspace-edukasi" className="py-10 md:py-14">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6 space-y-8">
            {/* Mode Switcher Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div
                role="tablist"
                aria-label="Mode Pembelajaran Edukasi BSB"
                className="w-full sm:w-auto grid grid-cols-1 sm:inline-flex rounded-md overflow-hidden border border-[var(--border)] bg-[var(--surface)]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'play'}
                  onClick={() => setActiveTab('play')}
                  className={`inline-flex items-center gap-2 px-4 py-3 font-ui text-xs uppercase tracking-[0.04em] font-semibold transition-colors cursor-pointer sm:whitespace-nowrap shrink-0 border-b sm:border-b-0 sm:border-r border-[var(--border)] ${
                    activeTab === 'play'
                      ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                      : 'bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-strong)]'
                  }`}
                >
                  <Gamepad2 className="w-4 h-4 shrink-0" />
                  <span>Mini-Game &amp; Simulator</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'encyclopedia'}
                  onClick={() => setActiveTab('encyclopedia')}
                  className={`inline-flex items-center gap-2 px-4 py-3 font-ui text-xs uppercase tracking-[0.04em] font-semibold transition-colors cursor-pointer sm:whitespace-nowrap shrink-0 border-b sm:border-b-0 sm:border-r border-[var(--border)] ${
                    activeTab === 'encyclopedia'
                      ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                      : 'bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-strong)]'
                  }`}
                >
                  <BookOpen className="w-4 h-4 shrink-0" />
                  <span>Bacaan Kode Plastik (PP, HDPE, dll)</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'glossary'}
                  onClick={() => setActiveTab('glossary')}
                  className={`inline-flex items-center gap-2 px-4 py-3 font-ui text-xs uppercase tracking-[0.04em] font-semibold transition-colors cursor-pointer sm:whitespace-nowrap shrink-0 ${
                    activeTab === 'glossary'
                      ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                      : 'bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-strong)]'
                  }`}
                >
                  <BookMarked className="w-4 h-4 shrink-0" />
                  <span>Glosarium Istilah Teknis</span>
                </button>
              </div>
            </div>

            {activeTab === 'play' && (
              <div className="space-y-10">
                <PlasticSortGame
                  onOpenPolymerDetail={handleOpenPolymerDetail}
                  focusPolymerId={focusGamePolymerId}
                />

                <FaspolProcessAnim onOpenGlossaryTerm={handleOpenGlossaryTerm} />

                {/* Technical Petasol & Material Reference Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="cprep-card p-6 flex flex-col justify-between gap-4">
                    <div className="space-y-2.5">
                      <span className="inline-block px-2 py-0.5 font-ui text-[11px] uppercase tracking-[0.04em] ds-status-info">
                        Fraksi Ideal
                      </span>
                      <h2 className="font-display text-xl uppercase text-[var(--text-primary)]">
                        Bahan Baku Reaktor FASPOL
                      </h2>
                      <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                        Plastik berkode <strong className="text-[var(--text-primary)]">PP (5)</strong>,{' '}
                        <strong className="text-[var(--text-primary)]">HDPE (2)</strong>, dan{' '}
                        <strong className="text-[var(--text-primary)]">LDPE/PE (4)</strong> dalam
                        kondisi kering dan bebas tanah memiliki rantai hidrokarbon murni
                        yang menghasilkan Petasol jernih.
                      </p>
                    </div>
                    <div className="pt-3 border-t border-[var(--border)] flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => handleOpenPolymerDetail('pp', 'Kembali ke Game')}
                        className="inline-flex items-center gap-1 text-xs font-ui font-bold text-[var(--link)] underline cursor-pointer"
                      >
                        <span>Baca PP (5)</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenPolymerDetail('hdpe', 'Kembali ke Game')}
                        className="inline-flex items-center gap-1 text-xs font-ui font-bold text-[var(--link)] underline cursor-pointer"
                      >
                        <span>Baca HDPE (2)</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="cprep-card p-6 flex flex-col justify-between gap-4">
                    <div className="space-y-2.5">
                      <span className="inline-block px-2 py-0.5 font-ui text-[11px] uppercase tracking-[0.04em] ds-status-warn">
                        Waspada Kontaminan
                      </span>
                      <h2 className="font-display text-xl uppercase text-[var(--text-primary)]">
                        Kenapa PET &amp; PVC Dipisah?
                      </h2>
                      <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                        <strong className="text-[var(--text-primary)]">PET (1)</strong> membentuk
                        padatan lilin di kondensor sehingga lebih bernilai didaur ulang
                        mekanik. <strong className="text-[var(--text-primary)]">PVC (3)</strong>{' '}
                        mengandung klorin yang menghasilkan gas HCl korosif bagi baja
                        reaktor.
                      </p>
                    </div>
                    <div className="pt-3 border-t border-[var(--border)] flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => handleOpenPolymerDetail('pet', 'Kembali ke Game')}
                        className="inline-flex items-center gap-1 text-xs font-ui font-bold text-[var(--link)] underline cursor-pointer"
                      >
                        <span>Baca PET (1)</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenPolymerDetail('pvc', 'Kembali ke Game')}
                        className="inline-flex items-center gap-1 text-xs font-ui font-bold text-[var(--link)] underline cursor-pointer"
                      >
                        <span>Baca PVC (3)</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="cprep-card p-6 flex flex-col justify-between gap-4">
                    <div className="space-y-2.5">
                      <span className="inline-block px-2 py-0.5 font-ui text-[11px] uppercase tracking-[0.04em] ds-status-ok">
                        Uji Laboratorium
                      </span>
                      <h2 className="font-display text-xl uppercase text-[var(--text-primary)]">
                        Riset BRIN &amp; Baperlitbang
                      </h2>
                      <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                        Melalui pengujian laboratorium bersama BRIN dan Baperlitbang
                        Kabupaten Banjarnegara, Petasol memiliki Cetane Number 54 yang
                        aman untuk traktor tani dan perahu nelayan.
                      </p>
                    </div>
                    <div className="pt-3 border-t border-[var(--border)] flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenGlossaryTerm('cetane-54')}
                        className="inline-flex items-center gap-1 text-xs font-ui font-bold text-[var(--link)] underline cursor-pointer"
                      >
                        <span>Apa arti Cetane Number 54?</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'encyclopedia' && (
              <div className="space-y-10">
                <PolymerEncyclopedia
                  selectedId={selectedPolymerId}
                  onSelectId={(id) => {
                    setSelectedPolymerId(id);
                    if (!id) setReturnContextLabel(null);
                  }}
                  readIds={readIds}
                  onMarkRead={markPolymerRead}
                  onPlayGameForGuide={handlePlayGameForGuide}
                  returnContextLabel={returnContextLabel}
                  onReturnToContext={handleReturnFromDetail}
                />

                <div id="tabel-kode-plastik">
                  <QuickComparisonTable
                    onOpenPolymerDetail={(id) =>
                      handleOpenPolymerDetail(id, 'Kembali ke Mini-Game')
                    }
                  />
                </div>
              </div>
            )}

            {activeTab === 'glossary' && (
              <GlossarySection
                onOpenPolymerDetail={(id) => handleOpenPolymerDetail(id)}
                highlightedTermId={highlightedGlossaryId}
              />
            )}

            {/* Deep Forest Bottom Call to Action */}
            <div className="raw-inverted p-6 md:p-10 flex flex-wrap items-center justify-between gap-6">
              <div className="max-w-xl">
                <h2 className="font-display text-xl sm:text-2xl uppercase">
                  Belajar Langsung di Workshop BSB Kasilib atau Pesan Produk
                </h2>
                <p className="text-sm sm:text-base mt-2 text-white/85">
                  Sekolah, instansi, dan komunitas dapat mengajukan kunjungan studi tiru
                  atau langsung memesan Petasol dan unit replika FASPOL.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
                <Link
                  href="/#booking"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-white/10 text-white border border-white/30 font-ui text-xs font-semibold uppercase tracking-[0.06em] hover:bg-white/20 transition-colors whitespace-nowrap"
                >
                  <CalendarCheck2 className="w-4 h-4" />
                  <span>Ajukan Kunjungan</span>
                </Link>
                <Link
                  href="/masuk?tab=buyer"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-[var(--accent)] text-white border border-white/20 font-ui text-xs font-semibold uppercase tracking-[0.06em] hover:bg-[var(--accent-hover)] transition-colors whitespace-nowrap"
                >
                  <span>Pesan Petasol</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
