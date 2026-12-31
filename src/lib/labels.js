// Put hints in the top layer so scroll containers and modal dialogs don't clip them.
export function showHint(anchor, text, rect = anchor.getBoundingClientRect()) {
  const hint = document.createElement('div');
  hint.className = 'hint';
  hint.setAttribute('role', 'tooltip');
  hint.popover = 'manual';
  hint.textContent = text;
  (anchor.closest('dialog') || document.body).append(hint);
  hint.showPopover();
  const { width, height } = hint.getBoundingClientRect();
  const left = Math.max(12, Math.min(rect.left, document.documentElement.clientWidth - width - 12));
  const top = rect.top >= height + 12 ? rect.top - height - 8 : rect.bottom + 8;
  hint.style.left = left + 'px';
  hint.style.top = Math.max(4, Math.min(top, innerHeight - height - 4)) + 'px';
  return () => {
    if (!hint.isConnected) return;
    hint.hidePopover();
    Promise.allSettled(hint.getAnimations().map(animation => animation.finished))
      .then(() => hint.remove());
  };
}

export function labelHints(root) {
  let hide;
  function clear() {
    hide?.();
    hide = null;
  }
  function reveal(event) {
    const target = event.target.closest('button, .truncate');
    clear();
    if (!target || (event.type === 'focusin' && !target.matches(':focus-visible'))) return;
    const labels = target.matches('.truncate') ? [target] : [...target.querySelectorAll('.truncate')];
    const clipped = labels.filter(label => label.scrollWidth > label.clientWidth);
    if (clipped.length) hide = showHint(target, clipped.map(label => label.textContent).join(' · '));
  }
  function escape(event) {
    if (event.key === 'Escape' && hide) {
      event.preventDefault();
      clear();
    }
  }
  const events = { mouseover: reveal, focusin: reveal, mouseout: clear, focusout: clear, click: clear, keydown: escape };
  for (const [type, handler] of Object.entries(events)) root.addEventListener(type, handler);
  window.addEventListener('scroll', clear, true);
  window.addEventListener('resize', clear);
  return {
    destroy() {
      clear();
      for (const [type, handler] of Object.entries(events)) root.removeEventListener(type, handler);
      window.removeEventListener('scroll', clear, true);
      window.removeEventListener('resize', clear);
    }
  };
}

export function focusIfClipped(label) {
  function update() {
    if (label.scrollWidth > label.clientWidth) label.tabIndex = 0;
    else label.removeAttribute('tabindex');
  }
  const observer = new ResizeObserver(update);
  observer.observe(label);
  return { update, destroy: () => observer.disconnect() };
}
