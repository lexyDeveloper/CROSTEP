<script lang="ts">
  import { symbolPath } from '../../core/symbols.ts';
  let { symbol, size = 28 }: { symbol: string; size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true" class="symbol">
  <path d={symbolPath(symbol)} />
</svg>
