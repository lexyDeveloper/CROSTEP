<script lang="ts">
  import { t } from '../i18n/index.svelte.ts';
  let { value = $bindable(), min = 1, max = 999, label, onchange }: {
    value: number; min?: number; max?: number; label: string; onchange?: (v: number) => void;
  } = $props();
  const set = (v: number) => {
    const next = Math.min(max, Math.max(min, Math.round(Number.isFinite(v) ? v : min)));
    value = next;
    onchange?.(next);
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  // 5.6.3: pulsación larga para repetir.
  function hold(delta: number) {
    const tick = (ms: number) => {
      timer = setTimeout(() => {
        set(value + delta);
        tick(Math.max(50, ms * 0.8));
      }, ms);
    };
    tick(400);
  }
  const release = () => clearTimeout(timer);
</script>

<div class="stepper" role="group" aria-label={label}>
  <span class="stepper-label">{label}</span>
  <button class="icon" aria-label="{t('less')} {label}" onclick={() => set(value - 1)} onpointerdown={() => hold(-1)} onpointerup={release} onpointerleave={release} onpointercancel={release}>−</button>
  <input type="number" inputmode="numeric" {min} {max} {value} aria-label={label} onchange={(e) => set(e.currentTarget.valueAsNumber)} />
  <button class="icon" aria-label="{t('more')} {label}" onclick={() => set(value + 1)} onpointerdown={() => hold(1)} onpointerup={release} onpointerleave={release} onpointercancel={release}>+</button>
</div>
