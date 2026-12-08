import { describe, expect, it } from "vitest";
import { packTemplateCsv, packTemplateJson, parseCsv, parsePackCsv, parsePackJson, slugify } from "./packFormat";

describe("plantillas", () => {
  it("la plantilla CSV se lee sin errores y trae las tiradas", () => {
    const pack = parsePackCsv(packTemplateCsv(), "Mis libros", "2024");
    expect(pack.errors).toEqual([]);
    expect(pack.spells.map((spell) => spell.name)).toEqual(["Chispa de ejemplo", "Ola de ejemplo"]);
    const [spark, wave] = pack.spells;
    expect(spark).toMatchObject({
      id: "pack:mis-libros:2024:chispa-de-ejemplo",
      edition: "2024",
      source: "Mis libros",
      level: 0,
      school: "evocation",
      classes: ["wizard", "sorcerer"],
      components: { verbal: true, somatic: true, material: false },
    });
    expect(spark.effect).toMatchObject({
      resolution: "attack",
      dice: "1d8",
      damageType: "fire",
      cantripScaling: "dice",
    });
    expect(wave.components).toMatchObject({ material: true, materialDescription: "una concha" });
    expect(wave.effect).toMatchObject({
      resolution: "save",
      save: "str",
      halfOnSave: true,
      dice: "3d6",
      damageType: "thunder",
      upcastDice: "1d6",
    });
  });

  it("la plantilla JSON se lee sin errores", () => {
    const pack = parsePackJson(packTemplateJson());
    expect(pack.name).toBe("Mis libros");
    expect(pack.errors).toEqual([]);
    expect(pack.spells).toHaveLength(2);
  });
});

describe("hojas de cálculo", () => {
  it("entiende punto y coma (Excel en español), comillas y saltos de línea", () => {
    expect(parseCsv('a;b\n"uno; dos";"con ""comillas""\ny salto"\n')).toEqual([
      ["a", "b"],
      ["uno; dos", 'con "comillas"\ny salto'],
    ]);
  });

  it("los títulos aceptan acentos y mayúsculas", () => {
    const csv =
      "Nombre;Nivel;Escuela;Tiempo;Alcance;Componentes;Duración;Clases\nLuz rara;0;Evocación;1 acción;Toque;V;1 hora;Bardo\n";
    const pack = parsePackCsv(csv, "Prueba", "2014");
    expect(pack.errors).toEqual([]);
    expect(pack.spells[0]).toMatchObject({ edition: "2014", duration: "1 hora", classes: ["bard"] });
  });

  it("dice qué fila tiene el error y no importa esa fila", () => {
    const csv = [
      "nombre,nivel,escuela,tiempo,alcance,componentes,duracion,clases,tirada,salvacion,dados,tipo_dano",
      "Bueno,1,Abjuración,1 acción,Toque,V,1 minuto,Mago,,,,",
      ",1,Abjuración,1 acción,Toque,V,1 minuto,Mago,,,,",
      "Nivel raro,12,Abjuración,1 acción,Toque,V,1 minuto,Mago,,,,",
      "Escuela rara,1,Cocina,1 acción,Toque,V,1 minuto,Mago,,,,",
      "Clase rara,1,Abjuración,1 acción,Toque,V,1 minuto,Panadero,,,,",
      "Sin salvación,1,Evocación,1 acción,Toque,V,1 minuto,Mago,salvación,,2d6,fuego",
      "Dados malos,1,Evocación,1 acción,Toque,V,1 minuto,Mago,ataque,,muchos,fuego",
      "Bueno,1,Abjuración,1 acción,Toque,V,1 minuto,Mago,,,,",
    ].join("\n");
    const pack = parsePackCsv(csv, "Prueba", "2024");
    expect(pack.spells.map((spell) => spell.name)).toEqual(["Bueno"]);
    expect(pack.errors).toEqual([
      "Fila 3: falta el nombre",
      "Fila 4 (Nivel raro): el nivel debe ser un número de 0 (truco) a 9",
      "Fila 5 (Escuela rara): no entiendo la escuela «Cocina»",
      "Fila 6 (Clase rara): no entiendo la clase «Panadero»",
      "Fila 7 (Sin salvación): falta la característica de la salvación (FUE, DES, CON, INT, SAB o CAR)",
      'Fila 8 (Dados malos): Los dados del efecto deben ser como "8d6" o "1d10".',
      "Fila 9 (Bueno): está repetido (misma clave y edición)",
    ]);
  });

  it("pide la fila de títulos", () => {
    expect(() => parsePackCsv("Luz,0\n", "Prueba", "2024")).toThrow(/títulos/);
  });
});

describe("JSON", () => {
  it("rechaza archivos que no son paquetes", () => {
    expect(() => parsePackJson("{ hola")).toThrow(/JSON válido/);
    expect(() => parsePackJson('{"formato": "otra-cosa"}')).toThrow(/no es un paquete/);
    expect(() => parsePackJson('{"formato": "grimorio-paquete", "nombre": "X", "hechizos": []}')).toThrow(
      /no tiene hechizos/,
    );
  });

  it("una fila puede ser de otra edición que el paquete", () => {
    const pack = parsePackJson(
      JSON.stringify({
        formato: "grimorio-paquete",
        nombre: "Mixto",
        edicion: "2024",
        hechizos: [
          {
            nombre: "Uno",
            nivel: 1,
            escuela: "illusion",
            tiempo: "1 acción",
            alcance: "Toque",
            duracion: "1 minuto",
            edicion: "2014",
          },
        ],
      }),
    );
    expect(pack.spells[0]).toMatchObject({ edition: "2014", id: "pack:mixto:2014:uno", school: "illusion" });
  });
});

it("las claves se forman sin acentos ni espacios", () => {
  expect(slugify("  Descarga Sobrenatural (Brujo)  ")).toBe("descarga-sobrenatural-brujo");
});
