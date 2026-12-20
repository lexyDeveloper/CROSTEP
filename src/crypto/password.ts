/** 8.6: política de contraseñas según NIST SP 800-63B (sin reglas de composición). */
export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;

const COMMON = new Set(
  ('1234567890 12345678910 0123456789 9876543210 qwertyuiop qwerty1234 qwerty12345 password12 password123 ' +
    'password1234 passw0rd123 contraseña contraseña1 contraseña123 contrasena123 1q2w3e4r5t 1qaz2wsx3edc ' +
    'iloveyou123 teamo123456 tequiero123 mexico12345 america1234 chivas12345 futbol12345 crochet123 crostep1234 ' +
    'abcdefghij abc1234567 aaaaaaaaaa 1111111111 0000000000 123123123123 123456789a a123456789 princesa123 ' +
    'bienvenido1 sunshine123 welcome1234 letmein1234 administrador admin123456 holamundo123 asdfghjkl1 zxcvbnm123').split(' '),
);

export type PasswordProblem = 'short' | 'long' | 'common' | null;
export function checkPassword(pw: string): PasswordProblem {
  const n = [...pw.normalize('NFC')].length;
  if (n < PASSWORD_MIN) return 'short';
  if (n > PASSWORD_MAX) return 'long';
  const low = pw.toLowerCase();
  if (COMMON.has(low) || new Set(low).size < 4) return 'common';
  return null;
}

/** 256 palabras: exactamente un byte aleatorio por palabra, sin sesgo. */
const WORDS = (
  'abeja abrigo agua aguja ajo ala alba alce aldea alga almeja alpaca ancla anillo ante apio arco ardilla arena armario ' +
  'aro arroz asno atril atun ave avena azul bahia balon bambu banco barco barro beso bingo blusa boca boda bola bolso ' +
  'bosque bota bote brazo brisa broche bruma buho burro cabra cacao cactus cafe caja calle cama campo canela canoa capa ' +
  'caracol carta casa cebra ceiba cejas cena cerro cesta chal chile cielo ciervo cima cinta cisne clavel clima cobre coco ' +
  'codo cola colibri concha copa coral corcho cordon corona costa crema cubo cuello cuerda cueva dado dalia danza dedal ' +
  'delfin diente disco dorado duna ebano eco encaje enebro erizo escudo espejo estambre estrella faro feria fibra fieltro ' +
  'flauta flor foca fogata fresa fruta fuente fuego gallo gancho ganso garza gato gema girasol globo gorra gota grano ' +
  'grillo gris grulla guante guinda haba hada harina hebra helecho hielo hierba higo hilo hoja hongo horno hueso huevo ' +
  'humo iglu iman isla jabon jade jarra jazmin jirafa joya juego junco koala lago lana lapiz laurel lazo leche lechuza ' +
  'lente leon libro lienzo lima limon lino lirio llama llave lluvia lobo loma loro lucero luna lupa madera maiz mango ' +
  'manta mapa marea margarita mariposa marfil masa mayo mazorca medalla melon menta mesa miel milpa mimbre mirlo mochila ' +
  'molino mono montura mora morsa mostaza mueble muela musgo nabo naranja nardo nave nido niebla nieve nogal nopal nube nuez obra ocaso ola olivo ombu onix orilla oro oso otono oveja ovillo paja palma paloma pampa pan panda papel parque pasto pato pavo pecera peine pera perla pez'
).split(' ').slice(0, 256);

export function passphrase(words = 6): string {
  const bytes = crypto.getRandomValues(new Uint8Array(words + 1));
  return [...bytes.slice(0, words)].map((b) => WORDS[b % WORDS.length]).join('-') + '-' + (bytes[words]! % 90 + 10);
}
export const WORD_COUNT = WORDS.length;
