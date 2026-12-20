<script lang="ts">
  import { Icon } from '../icons/index.ts';
  import { t } from '../i18n/index.svelte.ts';
  import Sheet from '../components/Sheet.svelte';
  let { onclose, onmove, ondup, ondel }: { onclose: () => void; onmove: (d: -1 | 1) => void; ondup: () => void; ondel: () => void } = $props();
</script>

<Sheet title={t('sub.pieces')} {onclose}>
  <button onclick={() => onmove(-1)}><Icon name="up" size={18} /> {t('r.moveUp')}</button>
  <button onclick={() => onmove(1)}><Icon name="down" size={18} /> {t('r.moveDown')}</button>
  <button onclick={() => { ondup(); onclose(); }}>{t('duplicate')}</button>
  <button class="danger" onclick={() => { ondel(); onclose(); }}>{t('delete')}</button>
</Sheet>
