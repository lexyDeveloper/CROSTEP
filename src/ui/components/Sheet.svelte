<script lang="ts">
  import { Icon } from '../icons/index.ts';
  import type { Snippet } from 'svelte';
  import { t } from '../i18n/index.svelte.ts';
  import { pushBack } from '../../services/back.ts';
  let { title, onclose, children }: { title: string; onclose: () => void; children: Snippet } = $props();
  let dialog: HTMLDialogElement;
  $effect(() => {
    const previous = document.activeElement as HTMLElement | null;
    dialog.showModal();
    const unregister = pushBack(() => onclose());
    return () => { unregister(); previous?.focus?.(); };
  });
</script>

<dialog
  bind:this={dialog}
  class="sheet"
  aria-label={title}
  oncancel={(e) => {
    e.preventDefault();
    onclose();
  }}
>
  <header class="sheet-head">
    <h2>{title}</h2>
    <button class="icon" onclick={onclose} aria-label={t('close')}><Icon name="close" /></button>
  </header>
  <div class="sheet-body">{@render children()}</div>
</dialog>
