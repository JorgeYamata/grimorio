// Datos del responsable para el aviso de privacidad (src/ui/pages/PrivacyPage.tsx).
// La ley mexicana pide identidad y domicilio del responsable y un medio de contacto. Mientras falte alguno,
// la página sale marcada como BORRADOR. OJO: todo lo que se escriba aquí es público (la página y el repositorio).
export const PRIVACY_CONTACT = {
  responsible: "", // nombre de la persona o empresa responsable
  address: "", // domicilio para oír y recibir notificaciones
  email: "", // correo para solicitudes de datos personales
};

export const PRIVACY_UPDATED = "1 de enero de 2027";

export const privacyIsComplete = Object.values(PRIVACY_CONTACT).every((value) => value.trim() !== "");
