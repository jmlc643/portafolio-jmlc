const $ = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) =>
  root.querySelector<T>(selector);
const $$ = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) => [
  ...root.querySelectorAll<T>(selector),
];

function highlightPiece(square: string | null) {
  document.dispatchEvent(new CustomEvent('chess:highlight', { detail: { square } }));
}

const tabs = $$<HTMLButtonElement>('[role=tab]');
function activateTab(target: HTMLButtonElement, focus = false) {
  for (const tab of tabs) {
    const selected = tab === target;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    const controlsId = tab.getAttribute('aria-controls');
    const panel = controlsId ? document.getElementById(controlsId) : null;
    if (panel) panel.hidden = !selected;
  }
  if (focus) target.focus();
}
tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => activateTab(tab));
  tab.addEventListener('keydown', (event) => {
    const key = event.key;
    if (key !== 'ArrowRight' && key !== 'ArrowLeft' && key !== 'Home' && key !== 'End') return;
    event.preventDefault();
    const count = tabs.length;
    const next =
      key === 'Home' ? 0 : key === 'End' ? count - 1 : (index + (key === 'ArrowRight' ? 1 : -1) + count) % count;
    const nextTab = tabs[next];
    if (nextTab) activateTab(nextTab, true);
  });
});

const milestones = $$('[data-milestone]');
function activateMilestone(target: HTMLElement) {
  for (const milestone of milestones) {
    const active = milestone === target;
    milestone.dataset.active = String(active);
    $('.trigger', milestone)?.setAttribute('aria-expanded', String(active));
  }
  highlightPiece(target.dataset.square ?? null);
}
for (const milestone of milestones) {
  milestone.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'mouse') activateMilestone(milestone);
  });
  milestone.addEventListener('pointerleave', () => highlightPiece(null));
  milestone.addEventListener('focusin', () => activateMilestone(milestone));
  $('.trigger', milestone)?.addEventListener('click', () => activateMilestone(milestone));
}

const skills = $$('[data-skill]');
for (const skill of skills) {
  skill.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'mouse') highlightPiece(skill.dataset.square ?? null);
  });
  skill.addEventListener('pointerleave', () => highlightPiece(null));
  skill.addEventListener('focusin', () => highlightPiece(skill.dataset.square ?? null));
  skill.addEventListener('focusout', () => highlightPiece(null));
}

const cards = $$('[data-project]');
for (const card of cards) {
  card.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'mouse') highlightPiece(card.dataset.square ?? null);
  });
  card.addEventListener('pointerleave', () => highlightPiece(null));
  card.addEventListener('focusin', () => highlightPiece(card.dataset.square ?? null));
}
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const el = entry.target as HTMLElement;
        el.dataset.active = String(entry.isIntersecting);
        if (entry.isIntersecting && matchMedia('(hover: none)').matches) highlightPiece(el.dataset.square ?? null);
      }
    },
    { rootMargin: '-40% 0px -40% 0px' },
  );
  cards.forEach((card) => observer.observe(card));
}

const navLinks = $$<HTMLAnchorElement>('[data-nav]');
const sections = $$('section.section');
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        for (const link of navLinks) {
          if (link.hash === `#${entry.target.id}`) link.setAttribute('aria-current', 'true');
          else link.removeAttribute('aria-current');
        }
      }
    },
    { rootMargin: '-45% 0px -50% 0px' },
  );
  sections.forEach((section) => observer.observe(section));
}

const copyButton = $<HTMLButtonElement>('#copy-email');
const copyStatus = $('#copy-status');
copyButton?.addEventListener('click', async () => {
  const email = $('#email');
  if (!email) return;
  const notify = (message: string) => {
    copyButton.textContent = message;
    if (copyStatus) copyStatus.textContent = message;
    setTimeout(() => {
      copyButton.textContent = 'Copiar correo';
    }, 2500);
  };
  try {
    await navigator.clipboard.writeText(email.textContent ?? '');
    notify('Correo copiado');
  } catch {
    getSelection()?.selectAllChildren(email);
    notify('Seleccionado, cópialo');
  }
});

const contactForm = $<HTMLFormElement>('#contact-form');
const contactSubmit = $<HTMLButtonElement>('#contact-submit');
const formStatus = $('#form-status');

contactForm?.addEventListener('submit', async (event) => {
  const action = contactForm.getAttribute('action');
  if (!action || contactForm.dataset.enabled !== 'true') {
    event.preventDefault();
    return;
  }

  event.preventDefault();
  if (!contactForm.reportValidity()) return;

  if (contactSubmit) {
    contactSubmit.disabled = true;
    contactSubmit.textContent = 'Enviando jugada…';
  }
  if (formStatus) {
    formStatus.removeAttribute('data-error');
    formStatus.textContent = 'Enviando mensaje…';
  }

  try {
    const response = await fetch(action, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: new FormData(contactForm),
    });
    const payload = (await response.json().catch(() => null)) as { success?: boolean; message?: string } | null;

    if (response.ok && payload?.success !== false) {
      contactForm.reset();
      if (formStatus) {
        formStatus.textContent = 'Mensaje recibido. ¡Gracias por escribirme!';
      }
    } else {
      throw new Error(payload?.message ?? 'No se pudo completar el envío.');
    }
  } catch {
    if (formStatus) {
      formStatus.dataset.error = 'true';
      formStatus.textContent = 'No se pudo enviar el mensaje. Inténtalo de nuevo o escríbeme directo al correo.';
    }
  } finally {
    if (contactSubmit) {
      contactSubmit.disabled = false;
      contactSubmit.textContent = 'Enviar mensaje';
    }
  }
});

const toggleBoard = $<HTMLButtonElement>('#toggle-board');
const toggleBoardLabel = $('#toggle-board-label');
function setBoardOnly(enabled: boolean) {
  document.body.classList.toggle('board-only', enabled);
  if (toggleBoard) {
    toggleBoard.setAttribute('aria-pressed', String(enabled));
  }
  if (toggleBoardLabel) {
    toggleBoardLabel.textContent = enabled ? '✕ Mostrar contenido' : 'Ver solo tablero';
  }
  document.dispatchEvent(new CustomEvent('chess:board-mode', { detail: { boardOnly: enabled } }));
}
toggleBoard?.addEventListener('click', () => {
  setBoardOnly(!document.body.classList.contains('board-only'));
});
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && document.body.classList.contains('board-only')) {
    setBoardOnly(false);
  }
});
