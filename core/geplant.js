// Hilfe für Module, die noch nicht gebaut sind: zeigt, was später hineinkommt.
// Ein geplantes Modul wird später durch ein echtes ersetzt, ohne dass sich sonst etwas ändert.

import { icon, esc, STATUS_TEXT } from './ui.js';

export function geplantesModul({ id, area, title, icon: ic, beschreibung, plan }) {
  return {
    id, area, title, icon: ic, beschreibung,
    status: 'geplant',
    schemaVersion: 1,
    render(container) {
      container.innerHTML = `
        <section class="card ${area}">
          <div class="row">
            <span class="ic ${area}">${icon(ic)}</span>
            <div><b>${esc(title)}</b><div class="note" style="margin:0">${STATUS_TEXT.geplant}</div></div>
          </div>
        </section>
        <section class="card">
          <h2>Was hier hineinkommt</h2>
          <ul class="plan">${plan.map(p => `<li>${esc(p)}</li>`).join('')}</ul>
          <p class="note">Dieser Baustein wird später hier eingesteckt. Der Rest der App bleibt dabei, wie er ist.</p>
        </section>`;
    }
  };
}
