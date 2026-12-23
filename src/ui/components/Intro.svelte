<script lang="ts">
  import { getPref, setPref } from '../../services/prefs.ts';
  import { t, type Key } from '../i18n/index.svelte.ts';

  /** Tarjeta «¿Qué es y cómo se usa?»: abierta al principio; si la cierras, la app lo recuerda. */
  let { id }: { id: string } = $props();
  let open = $state(true);
  $effect(() => {
    const key = `intro.${id}`;
    void getPref<boolean>(key).then((v) => { open = v !== false; });
  });
  function toggled(e: Event): void {
    open = (e.currentTarget as HTMLDetailsElement).open;
    setPref(`intro.${id}`, open);
  }
</script>

<details class="intro" {open} ontoggle={toggled}>
  <summary>{t('wi.title')}</summary>
  <p>{t(`wi.${id}.what` as Key)}</p>
  <p class="muted">{t(`wi.${id}.how` as Key)}</p>
</details>
