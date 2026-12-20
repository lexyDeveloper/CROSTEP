<script lang="ts">
  import { Icon } from '../icons/index.ts';
  import { t } from '../i18n/index.svelte.ts';
  let { label, text, count, warn, color, selected, onedit, onactions, ondelete, onduplicate }: {
    label: string; text: string; count: number; warn: string; color: string; selected: boolean;
    onedit: () => void; onactions: () => void; ondelete: () => void; onduplicate: () => void;
  } = $props();
  // 5.6.4: deslizar a la izquierda borra, a la derecha duplica; mantener pulsado abre acciones y reordena.
  let dx = $state(0);
  let startX = 0, startY = 0, active = false, moved = false;
  let hold: ReturnType<typeof setTimeout> | undefined;
  function down(e: PointerEvent) {
    startX = e.clientX; startY = e.clientY; active = true; moved = false;
    hold = setTimeout(() => { if (active && !moved) { active = false; dx = 0; onactions(); } }, 550);
  }
  function move(e: PointerEvent) {
    if (!active) return;
    const x = e.clientX - startX;
    if (Math.abs(e.clientY - startY) > 12 && Math.abs(x) < 12) { cancel(); return; }
    if (Math.abs(x) > 8) { moved = true; clearTimeout(hold); dx = Math.max(-140, Math.min(140, x)); }
  }
  function up() {
    clearTimeout(hold);
    if (!active) return;
    active = false;
    const x = dx; dx = 0;
    if (x < -90) ondelete();
    else if (x > 90) onduplicate();
    else if (!moved) onedit();
  }
  function cancel() { active = false; clearTimeout(hold); dx = 0; }
  function key(e: KeyboardEvent) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onedit(); }
    else if (e.key === 'Delete') ondelete();
    else if (e.key === 'ContextMenu') { e.preventDefault(); onactions(); }
  }
</script>

<div class="card round" class:warn={!!warn} class:selected style:transform="translateX({dx}px)" style="padding:6px 8px 6px 0"
  role="button" tabindex="0" onkeydown={key}
  onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={cancel} oncontextmenu={(e) => { e.preventDefault(); onactions(); }}>
  <span class="bar" style:background={color}></span>
  <span class="n">{label}</span>
  <span style="min-width:0;overflow-wrap:anywhere">{text}{#if warn}<br /><small><Icon name="warn" size={14} /> {warn}</small>{/if}</span>
  <strong aria-label={t('r.times')}>{count}</strong>
</div>
