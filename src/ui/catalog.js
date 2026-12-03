import {
  OLFACTIVE_FILTERS,
  MARQUEE_HOUSES,
  PERFUMES,
  getPerfumeWhatsAppUrl,
} from '../data/perfumes.js';

const WHATSAPP_ICON_SVG = `
  <svg class="wa-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
    <path fill="currentColor" d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.14 1.6 5.95L0 24l6.33-1.66a11.84 11.84 0 0 0 5.73 1.46h.01c6.55 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.42ZM12.07 21.8h-.01a9.86 9.86 0 0 1-5.03-1.38l-.36-.21-3.76.99 1-3.66-.24-.38a9.84 9.84 0 0 1-1.51-5.26c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.12 1.03 6.99 2.9a9.82 9.82 0 0 1 2.9 7c0 5.45-4.44 9.89-9.88 9.89Zm5.42-7.4c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.08-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.21 5.08 4.5.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z"/>
  </svg>
`;

export function initMarquee(trackContainer) {
  if (!trackContainer) return;

  const createGroup = (isClone) => {
    const group = document.createElement('div');
    group.className = 'marquee__group';
    if (isClone) {
      group.setAttribute('aria-hidden', 'true');
    }

    MARQUEE_HOUSES.forEach((house) => {
      const item = document.createElement('span');
      item.className = 'marquee__item';
      item.textContent = house;
      group.appendChild(item);

      const dot = document.createElement('span');
      dot.className = 'marquee__dot';
      dot.setAttribute('aria-hidden', 'true');
      dot.textContent = '·';
      group.appendChild(dot);
    });

    return group;
  };

  trackContainer.innerHTML = '';
  trackContainer.appendChild(createGroup(false));
  trackContainer.appendChild(createGroup(true));
}

export function initCatalog({ filtersEl, gridEl, countEl }) {
  if (!filtersEl || !gridEl) return;

  let activeFilter = 'all';

  const renderFilters = () => {
    filtersEl.innerHTML = '';
    OLFACTIVE_FILTERS.forEach((filter) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'filter-pill';
      btn.dataset.filter = filter.id;
      btn.setAttribute('aria-pressed', String(filter.id === activeFilter));
      if (filter.id === activeFilter) {
        btn.classList.add('is-active');
      }
      btn.textContent = filter.label;

      btn.addEventListener('click', () => {
        if (activeFilter === filter.id) return;
        activeFilter = filter.id;
        renderFilters();
        renderCards();
      });

      filtersEl.appendChild(btn);
    });
  };

  const renderCards = () => {
    const filtered =
      activeFilter === 'all'
        ? PERFUMES
        : PERFUMES.filter((item) => item.category === activeFilter);

    if (countEl) {
      const label = filtered.length === 1 ? 'fragancia' : 'fragancias';
      countEl.textContent = `${filtered.length} ${label}`;
    }

    gridEl.innerHTML = '';

    filtered.forEach((perfume, idx) => {
      const card = document.createElement('article');
      card.className = 'perfume-card';
      card.dataset.category = perfume.category;
      card.style.setProperty('--card-accent', perfume.accent);
      card.style.setProperty('--stagger', `${idx * 35}ms`);

      const waUrl = getPerfumeWhatsAppUrl(perfume.name);
      const isFeatured = perfume.availability === 'Más pedido';

      card.innerHTML = `
        <div class="perfume-card__aura" aria-hidden="true"></div>
        <div class="perfume-card__top">
          <span class="perfume-card__house">${perfume.house}</span>
          <span class="perfume-card__badge ${isFeatured ? 'perfume-card__badge--featured' : ''}">
            ${perfume.availability}
          </span>
        </div>

        <div class="perfume-card__body">
          <h3 class="perfume-card__name">${perfume.name}</h3>
          <p class="perfume-card__profile">${perfume.profile}</p>

          <ul class="perfume-card__notes" aria-label="Notas olfativas de ${perfume.name}">
            ${perfume.notes.map((note) => `<li>${note}</li>`).join('')}
          </ul>
        </div>

        <div class="perfume-card__footer">
          <span class="perfume-card__intensity">${perfume.intensity}</span>
          <a
            class="btn btn--gold perfume-card__cta"
            href="${waUrl}"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Pedir ${perfume.name} por WhatsApp"
          >
            ${WHATSAPP_ICON_SVG}
            <span>Pedir por WhatsApp</span>
          </a>
        </div>
      `;

      gridEl.appendChild(card);
    });
  };

  renderFilters();
  renderCards();
}
