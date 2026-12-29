import { createRoot } from 'react-dom/client';
import { App } from './App';
import { GameController } from './features/phonics/controller';
import { RecordedAudio } from './services/audio';
import { LocalProgressRepository } from './services/storage';
import './styles/game.css';

const controller = new GameController({
  audio: new RecordedAudio(),
  repository: new LocalProgressRepository(),
});

const root = document.getElementById('root');
if (!root) throw new Error('The application root is missing.');
createRoot(root).render(<App controller={controller} />);
