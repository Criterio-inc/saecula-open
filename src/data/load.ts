import rawConfig from '../../data/game.json';
import { gameConfigSchema } from './schema';

export function loadGameConfig() {
  return gameConfigSchema.parse(rawConfig);
}
