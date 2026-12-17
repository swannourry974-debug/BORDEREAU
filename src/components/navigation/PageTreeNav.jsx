import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { PAGE_SPACES } from '@/lib/pageTree';

const isCurrent = (path, url, pathname) =>
  path === url || (!path.includes('?') && path === pathname);

export default function PageTreeNav({ activeSpaceId, canSeeAdmin = false, onNavigate }) {
  const location = useLocation();
  const url = `${location.pathname}${location.search}`;

  const spaces = useMemo(
    () => PAGE_SPACES.filter((space) => space.id !== 'admin' || canSeeAdmin),
    [canSeeAdmin]
  );

  const detectedSpaceId = useMemo(() => {
    const matches = spaces.filter((space) =>
      space.rubriques.some(
        (rubrique) =>
          isCurrent(rubrique.path, url, location.pathname)
          || rubrique.sousRubriques.some((sub) => isCurrent(sub.path, url, location.pathname))
      )
    );
    return (matches.find((space) => space.id === activeSpaceId) || matches[0])?.id;
  }, [spaces, url, location.pathname, activeSpaceId]);

  const [spaceId, setSpaceId] = useState(detectedSpaceId || activeSpaceId || spaces[0]?.id);
  // null = suivre la page courante, '' = tout replier, sinon la rubrique ouverte.
  const [manualOpenId, setManualOpenId] = useState(null);

  useEffect(() => {
    if (detectedSpaceId) setSpaceId(detectedSpaceId);
  }, [detectedSpaceId]);

  useEffect(() => {
    setManualOpenId(null);
  }, [url]);

  const space = spaces.find((item) => item.id === spaceId) || spaces[0];
  if (!space) return null;

  const currentRubrique = space.rubriques.find((rubrique) =>
    rubrique.sousRubriques.some((sub) => isCurrent(sub.path, url, location.pathname))
  );
  const openId = manualOpenId !== null ? manualOpenId : (currentRubrique?.id ?? null);

  return (
    <div>
      <div role="tablist" aria-label="Espaces" style={{ display: 'flex', gap: 4, padding: '0 10px 12px' }}>
        {spaces.map((item) => {
          const active = item.id === space.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setSpaceId(item.id);
                setManualOpenId(null);
              }}
              style={{
                flex: 1,
                padding: '7px 4px',
                background: active ? 'var(--bordeaux)' : 'transparent',
                color: active ? 'var(--creme)' : 'var(--encre-douce)',
                border: `1px solid ${active ? 'var(--bordeaux)' : 'var(--bordero-line)'}`,
                cursor: 'pointer',
                fontFamily: "'Inter', sans-serif",
                fontSize: 9,
                fontWeight: 700,
                letterSpacing: 1,
                textTransform: 'uppercase',
                whiteSpace: 'nowrap',
              }}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <nav aria-label={`Pages de l’espace ${space.label}`}>
        {space.rubriques.map((rubrique) => {
          const rubriqueActive = isCurrent(rubrique.path, url, location.pathname);
          const open = openId === rubrique.id;
          return (
            <div key={rubrique.id}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  borderLeft: rubriqueActive ? '3px solid var(--bordeaux)' : '3px solid transparent',
                  background: rubriqueActive ? 'rgba(110,30,46,0.07)' : 'transparent',
                }}
              >
                <Link
                  to={rubrique.path}
                  onClick={onNavigate}
                  aria-current={rubriqueActive ? 'page' : undefined}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    padding: '11px 6px 11px 17px',
                    color: rubriqueActive ? 'var(--bordeaux)' : 'var(--encre-douce)',
                    fontFamily: "'Inter', sans-serif",
                    fontSize: 11,
                    fontWeight: rubriqueActive ? 700 : 500,
                    letterSpacing: 1.6,
                    textTransform: 'uppercase',
                    textDecoration: 'none',
                  }}
                >
                  {rubrique.label}
                </Link>
                {rubrique.sousRubriques.length > 0 && (
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-label={`Sous-rubriques de ${rubrique.label}`}
                    onClick={() => setManualOpenId(open ? '' : rubrique.id)}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      padding: '10px 14px 10px 4px',
                      color: 'var(--encre-douce)',
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    <ChevronDown
                      size={14}
                      style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s ease' }}
                    />
                  </button>
                )}
              </div>

              {open && rubrique.sousRubriques.map((sub) => {
                const subActive = isCurrent(sub.path, url, location.pathname);
                return (
                  <Link
                    key={`${rubrique.id}-${sub.path}`}
                    to={sub.path}
                    onClick={onNavigate}
                    aria-current={subActive ? 'page' : undefined}
                    style={{
                      display: 'block',
                      padding: '8px 10px 8px 30px',
                      background: subActive ? 'rgba(110,30,46,0.05)' : 'transparent',
                      color: subActive ? 'var(--bordeaux)' : 'rgba(26,16,8,0.5)',
                      fontFamily: "'Inter', sans-serif",
                      fontSize: 10,
                      fontWeight: subActive ? 700 : 500,
                      letterSpacing: 1.2,
                      textTransform: 'uppercase',
                      textDecoration: 'none',
                      borderLeft: subActive ? '3px solid rgba(110,30,46,0.4)' : '3px solid transparent',
                    }}
                  >
                    {sub.label}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>
    </div>
  );
}