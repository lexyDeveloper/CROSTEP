import { mount } from 'svelte';
import App from './ui/App.svelte';
import './ui/app.css';

/** 9.4: con Trusted Types obligatorio, solo se permiten Workers del mismo origen. */
const tt = (window as unknown as { trustedTypes?: { createPolicy: (n: string, o: object) => unknown } }).trustedTypes;
if (tt) {
  try {
    tt.createPolicy('default', {
      createScriptURL: (u: string) => {
        if (new URL(u, location.href).origin !== location.origin) throw new TypeError('blocked');
        return u;
      },
      createHTML: () => {
        throw new TypeError('blocked');
      },
      createScript: () => {
        throw new TypeError('blocked');
      },
    });
  } catch {
    /* la política ya existe (recarga en caliente) */
  }
}

mount(App, { target: document.getElementById('app')! });
