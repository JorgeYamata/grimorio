import { useAppMode } from "../appMode";
import CharacterListPage from "./CharacterListPage";
import DmHomePage from "./tables/DmHomePage";

// El inicio cambia con el modo: tus personajes (Jugador) o tus mesas (DM).
export default function HomePage() {
  return useAppMode() === "dm" ? <DmHomePage /> : <CharacterListPage />;
}
