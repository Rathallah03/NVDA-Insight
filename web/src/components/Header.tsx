import { useEffect, useRef } from "react";

interface HeaderProps {
  theme: "dark" | "light";
  onToggleTheme: () => void;
  repoUrl: string;
  mobileMenuOpen: boolean;
  onSetMobileMenuOpen: (open: boolean) => void;
}

const NAV_ITEMS = [
  { href: "#forecast", label: "Live Forecast" },
  { href: "#simulator", label: "Simulator What-If" },
  { href: "#evaluasi", label: "Evaluasi & VIF" },
  { href: "#metodologi", label: "Keterbatasan & Tim" },
];

export function Header({
  theme,
  onToggleTheme,
  repoUrl,
  mobileMenuOpen,
  onSetMobileMenuOpen,
}: HeaderProps) {
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (mobileMenuOpen) {
      wasOpenRef.current = true;
      closeBtnRef.current?.focus();
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false;
      menuBtnRef.current?.focus();
    }
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onSetMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen, onSetMobileMenuOpen]);

  return (
    <header className="site-header">
      <div className="container header-inner">
        <a href="#forecast" className="brand-link">
          <span className="brand-ticker">NVDA</span>
          <span className="brand-name">NVDA Insight</span>
        </a>

        <nav className="desktop-nav" aria-label="Navigasi utama">
          {NAV_ITEMS.map((item) => (
            <a key={item.href} href={item.href} className="nav-link">
              {item.label}
            </a>
          ))}
        </nav>

        <div className="header-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={onToggleTheme}
            aria-pressed={theme === "light"}
          >
            {theme === "dark" ? "Mode Terang" : "Mode Gelap"}
          </button>

          <a
            href={repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-ghost repo-link-desktop"
          >
            GitHub
          </a>

          <button
            ref={menuBtnRef}
            type="button"
            className="btn-secondary mobile-menu-btn"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            onClick={() => onSetMobileMenuOpen(true)}
          >
            Menu
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <>
          <div
            className="drawer-backdrop"
            aria-hidden="true"
            onClick={() => onSetMobileMenuOpen(false)}
          />
          <div
            id="mobile-nav-drawer"
            className="mobile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Menu navigasi NVDA Insight"
          >
            <div className="drawer-header">
              <span className="brand-name">Navigasi</span>
              <button
                ref={closeBtnRef}
                type="button"
                className="btn-secondary"
                onClick={() => onSetMobileMenuOpen(false)}
              >
                Tutup
              </button>
            </div>

            <nav className="drawer-nav" aria-label="Navigasi mobile">
              {NAV_ITEMS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="drawer-link"
                  onClick={() => onSetMobileMenuOpen(false)}
                >
                  {item.label}
                </a>
              ))}
              <a
                href={repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="drawer-link"
                onClick={() => onSetMobileMenuOpen(false)}
              >
                Buka Repositori GitHub
              </a>
            </nav>
          </div>
        </>
      )}
    </header>
  );
}
