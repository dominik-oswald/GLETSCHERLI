// Gepinnte Szene: Die Bühne bleibt stehen (CSS position: sticky), die Textschritte laufen vorbei.
// Desktop: Ein Schritt ist aktiv, sobald er die Mitte des Fensters erreicht.
// Schmale Bildschirme: Die Bühne steht oben, die Textkarten laufen darüber. Ein Schritt wird
// schon aktiv, wenn seine Karte im unteren Drittel auftaucht, damit die Grafik darüber frei bleibt.

const narrow = window.matchMedia('(max-width: 60rem)');

export function scene(el, onStep) {
  const steps = [...el.querySelectorAll('.step')];
  let current = -1;
  let io;
  const set = (i) => {
    if (i === current) return;
    current = i;
    steps.forEach((s, j) => s.classList.toggle('is-active', j === i));
    onStep(i);
  };
  const observe = () => {
    io?.disconnect();
    io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) set(steps.indexOf(e.target));
    }, { rootMargin: narrow.matches ? '-66% 0px -12% 0px' : '-48% 0px -48% 0px' });
    steps.forEach((s) => io.observe(s));
  };
  observe();
  narrow.addEventListener('change', observe);
  // Vor dem ersten Schritt: Bühne im Zustand 0
  onStep(0);
  return { redraw: () => onStep(Math.max(0, current)), get current() { return current; } };
}
