// Reglas para las contraseñas NUEVAS (crear cuenta, recuperarla o cambiarla).
// Al iniciar sesión no se revisan: las cuentas de antes siguen entrando con la suya.

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72; // el límite del cifrado que usa Supabase (bcrypt)

// Las que primero prueba quien quiere entrar a la fuerza.
const COMMON = [
  "password",
  "contraseña",
  "contrasena",
  "qwerty",
  "asdfgh",
  "abc",
  "abc123",
  "iloveyou",
  "teamo",
  "tequiero",
  "admin",
  "welcome",
  "bienvenido",
  "dragon",
  "grimorio",
  "mexico",
  "america",
  "futbol",
  "pokemon",
  "12345",
  "54321",
];

export interface PasswordCheck {
  id: "length" | "letter" | "number" | "guess";
  label: string;
  ok: boolean;
}

export function checkPassword(password: string, email = ""): PasswordCheck[] {
  const lower = password.toLowerCase();
  const user = email.split("@")[0].trim().toLowerCase();
  // Lo que queda al quitar números y signos del final: "Dragon2024!" sigue siendo "dragon".
  const core = lower.replace(/[^a-zñáéíóú]/g, "");
  const common = COMMON.some((word) => core === word || lower === word) || /^(\d)\1*$/.test(lower) || isSequence(lower);
  const hasUser = user.length >= 4 && lower.includes(user);
  return [
    { id: "length", label: `Al menos ${PASSWORD_MIN} caracteres`, ok: password.length >= PASSWORD_MIN },
    { id: "letter", label: "Una letra", ok: /\p{L}/u.test(password) },
    { id: "number", label: "Un número", ok: /\d/.test(password) },
    {
      id: "guess",
      label: "Que no sea fácil de adivinar (ni tu correo, ni “dragon123”)",
      ok: password.length > 0 && !common && !hasUser,
    },
  ];
}

// null = la contraseña sirve; si no, qué le falta.
export function passwordProblem(password: string, email = ""): string | null {
  if (new TextEncoder().encode(password).length > PASSWORD_MAX) return "La contraseña es demasiado larga.";
  const missing = checkPassword(password, email).filter((check) => !check.ok);
  return missing.length === 0 ? null : `A tu contraseña le falta: ${missing[0].label.toLowerCase()}.`;
}

// "12345678", "87654321", "abcdefgh"
function isSequence(text: string): boolean {
  if (text.length < 4) return false;
  const steps = new Set<number>();
  for (let i = 1; i < text.length; i += 1) steps.add(text.charCodeAt(i) - text.charCodeAt(i - 1));
  return steps.size === 1 && (steps.has(1) || steps.has(-1));
}

// El código que llega por correo (Supabase manda de 6 a 10 números).
export function cleanEmailCode(text: string): string {
  return text.replace(/\D/g, "").slice(0, 10);
}
