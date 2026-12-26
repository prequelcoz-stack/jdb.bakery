import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register service worker for installable JDB Admin Portal PWA
registerSW({immediate: true});

createRoot(document.getElementById('root')!).render(<App />);
