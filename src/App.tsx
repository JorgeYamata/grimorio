import { Navigate, Route, Routes } from "react-router";
import AppLayout from "./ui/AppLayout";
import CharacterListPage from "./ui/pages/CharacterListPage";
import CharacterSheetPage from "./ui/pages/CharacterSheetPage";
import NewCharacterPage from "./ui/pages/NewCharacterPage";
import Placeholder from "./ui/pages/Placeholder";
import SummaryTab from "./ui/pages/sheet/SummaryTab";

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<CharacterListPage />} />
        <Route path="personaje/nuevo" element={<NewCharacterPage />} />

        <Route path="personaje/:id" element={<CharacterSheetPage />}>
          <Route index element={<Navigate to="resumen" replace />} />
          <Route path="resumen" element={<SummaryTab />} />
          <Route path="atributos" element={<Placeholder title="Atributos y habilidades" stage={4} />} />
          <Route path="inventario" element={<Placeholder title="Inventario y equipo" stage={5} />} />
          <Route path="hechizos" element={<Placeholder title="Libro de hechizos" stage={6} />} />
          <Route path="progreso" element={<Placeholder title="Experiencia y progresión" stage={7} />} />
          <Route path="notas" element={<Placeholder title="Notas y registro de aventuras" stage={3} />} />
        </Route>

        <Route path="catalogo" element={<Placeholder title="Catálogo de hechizos y objetos" stage={6} />} />
        <Route path="ajustes" element={<Placeholder title="Ajustes y copias de seguridad" stage={8} />} />
        <Route path="*" element={<Placeholder title="Página no encontrada" />} />
      </Route>
    </Routes>
  );
}