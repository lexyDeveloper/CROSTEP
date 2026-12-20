<script lang="ts">
  import { ICONS, type IconName } from './paths.ts';
  let { name, size = 22, label }: { name: IconName; size?: number; label?: string } = $props();
  const def = $derived(ICONS[name] as { d: readonly string[]; fill?: boolean });
</script>

<!-- Ícono de pincel: pincelada ancha translúcida debajo y trazo firme encima. Decorativo salvo que se dé `label`. -->
<svg class="icon-svg" width={size} height={size} viewBox="0 0 24 24" fill="none" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'} focusable="false">
  <g class="brush" transform="translate(0.7 0.9)">
    {#each def.d as d, i (i)}<path {d} fill={def.fill ? 'currentColor' : 'none'} />{/each}
  </g>
  <g class="ink">
    {#each def.d as d, i (i)}<path {d} fill={def.fill ? 'currentColor' : 'none'} fill-opacity={def.fill ? 0.35 : 0} />{/each}
  </g>
</svg>
