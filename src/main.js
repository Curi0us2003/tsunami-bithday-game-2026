import './styles/tokens.css';
import './styles/base.css';
import './styles/ui.css';
import './styles/memories.css';
import './styles/carefree.css';
import { Game } from './game.js';

const game = new Game(document.getElementById('world'), document.getElementById('ui'));
game.boot();

// Developer testing mode: add ?dev=1 to the URL for level select + test hooks.
if (game.dev) window.__OF = game.devApi();
