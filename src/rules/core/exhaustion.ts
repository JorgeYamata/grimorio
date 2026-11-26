import type { Edition } from "../../models/character";

// Reglas 2014: cada nivel agrega un efecto nuevo y se acumulan.
const effects2014 = [
  "Desventaja en las pruebas de característica",
  "Velocidad reducida a la mitad",
  "Desventaja en tiradas de ataque y de salvación",
  "Puntos de golpe máximos reducidos a la mitad",
  "Velocidad reducida a 0",
];

// Efectos del agotamiento según la edición del personaje.
export function exhaustionEffects(edition: Edition, level: number): string[] {
  if (level <= 0) return [];
  if (level >= 6) return ["Muerte"];

  if (edition === "2014") {
    return effects2014.slice(0, level);
  }

  // Reglas 2024: −2 a las pruebas d20 y −5 pies de velocidad por cada nivel.
  return [`−${level * 2} a todas las pruebas d20`, `−${level * 5} pies de velocidad`];
}