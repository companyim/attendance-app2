import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { clearLegacyLocalAuth } from './utils/authStorage';
import './index.css';

clearLegacyLocalAuth();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);


