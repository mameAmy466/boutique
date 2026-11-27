// Petit canal pour renvoyer le code scanné à l'écran qui a ouvert le scanner.
type Listener = (code: string) => void;
let listener: Listener | null = null;

export function onNextScan(fn: Listener) {
  listener = fn;
}

export function emitScan(code: string) {
  const fn = listener;
  listener = null;
  fn?.(code);
}
