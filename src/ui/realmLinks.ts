// Genvägar in i det egna rikets rum. Inga order ges här.
import { useUIStore, type CountryTab } from './store';

export function openRealmPanel(tab: CountryTab) {
  const state = useUIStore.getState(), player = state.world?.playerId; if (!player) return;
  state.selectCountry(player); state.openRoom('realm', tab);
}
