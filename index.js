import { registerRootComponent } from 'expo';

import App from './App';
import { bootstrap } from './src/bootstrap';

// Start CarPlay / playback-state monitoring outside the React tree.
// (When launched from CarPlay first, the iPhone screen may never be shown.)
bootstrap();

registerRootComponent(App);
